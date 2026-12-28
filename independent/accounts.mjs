// Only the hash of the bearer cookie is stored. Device IDs are unrelated display handles.
const day=86400000
export const lifetime=400*day
const shortLife=12*60*60*1000
const enc=new TextEncoder()
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))
async function derive(p,s,e){
 const k=await crypto.subtle.importKey('raw',enc.encode(p+e.ACCESS),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(s),iterations:100000},k,256))
}
const reply=(msg,status=200)=>new Response(msg,{status})
const validPassword=s=>s.length<=24&&Array.from(s).length>=6&&Array.from(s).length<=12
const passwordHint='密码需为 6–12 位'
function withSession(body,key,remember=true){
 const ttl=!key?'; Max-Age=0':remember?'; Max-Age='+lifetime/1000:''
 return new Response(body,{headers:{'Set-Cookie':'__Host-user='+key+'; Path=/; Secure; HttpOnly; SameSite=Lax'+ttl}})
}
function deviceLabel(ua=''){
 if(ua.includes('KwizPad/'))return 'iPad · Kwiz App'
 if(ua.includes('KwizApp/'))return 'iPhone · Kwiz App'
 if(ua.includes('KwizHD/'))return 'Android · Kwiz HD'
 if(ua.includes('KwizAndroid/'))return 'Android · Kwiz App'
 const os=/iPad/.test(ua)?'iPad':/iPhone/.test(ua)?'iPhone':/Android/.test(ua)?'Android':/Macintosh/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':/Linux/.test(ua)?'Linux':'网页'
 const browser=/Edg[A-Za-z]*\//.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'浏览器'
 return os+' · '+browser
}
// This function runs in the accounts Durable Object. All session checks and dependent
// mutations below are synchronous SQL unless the current session is explicitly rechecked.
export async function accounts(req,sql,e){
 const run=(q,...v)=>sql.exec(q,...v).toArray()
 run('CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,pw TEXT,invite TEXT UNIQUE,temporary INTEGER)')
 run('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER)')
 run('CREATE TABLE IF NOT EXISTS devices(token TEXT PRIMARY KEY,id TEXT UNIQUE,label TEXT,seen INTEGER,remember INTEGER)')
 run('CREATE TABLE IF NOT EXISTS limits(ip TEXT PRIMARY KEY,n INTEGER,until INTEGER)')
 run("INSERT OR IGNORE INTO users VALUES('demo_owner',?,?,NULL,1)",e.SALT,e.FIRST)
 const path=new URL(req.url).pathname
 const key=req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-user=([a-f0-9-]{36})(?:;|$)/)?.[1]
 const token=key?await hash(key):''
 const now=Date.now()
 const current=()=>run('SELECT s.name,s.expires,d.id,d.seen,d.remember FROM sessions s LEFT JOIN devices d USING(token) WHERE s.token=? AND s.expires>?',token,Date.now())[0]
 const session=key?current():null
 const label=deviceLabel(req.headers.get('User-Agent')||'')
 const clean=()=>run('DELETE FROM devices WHERE NOT EXISTS(SELECT 1 FROM sessions WHERE sessions.token=devices.token)')
 if(path==='/who'){
   if(!session)return reply('')
   // A still-valid pre-upgrade session joins the rolling scheme on its first visit.
   if(!session.id)run('INSERT INTO devices VALUES(?,?,?,?,1)',token,crypto.randomUUID(),label,now)
   else if(now-session.seen>=900000)run('UPDATE devices SET seen=?,label=? WHERE token=?',now,label,token)
   if(session.remember!==0&&session.expires<=now+lifetime-day){
     run('UPDATE sessions SET expires=? WHERE token=?',now+lifetime,token)
     return withSession(session.name,key)
   }
   return reply(session.name)
 }
 if(path==='/logout'){
   run('DELETE FROM sessions WHERE token=?',token)
   run('DELETE FROM devices WHERE token=?',token)
   return withSession('','')
 }
 if(['/devices','/revoke','/password'].includes(path)){
   if(!session||req.headers.get('X-Account')!==session.name)return reply('请重新登录后再试',401)
   if(path==='/devices'){
     const rows=run('SELECT d.id,d.label,d.seen,d.remember,s.token=? AS active FROM sessions s LEFT JOIN devices d USING(token) WHERE s.name=? AND s.expires>? ORDER BY active DESC,d.seen DESC',token,session.name,now)
     return Response.json(rows.map(({id,label,seen,remember,active})=>({id,label:label||'旧版登录',seen,remember:remember!==0,active:!!active})))
   }
   if(path==='/revoke'){
     const id=req.headers.get('X-Device')
     if(id==='others')run('DELETE FROM sessions WHERE name=? AND token<>?',session.name,token)
     else if(!id||!run('DELETE FROM sessions WHERE name=? AND token<>? AND token=(SELECT token FROM devices WHERE id=?) RETURNING name',session.name,token,id).length)
       return reply('设备已退出，请重新查看',404)
     clean()
     return reply('ok')
   }
 }
 if(!['/register','/login','/password'].includes(path))return reply('',404)
 const ip=req.headers.get('CF-Connecting-IP')||'local'
 run('DELETE FROM limits WHERE until<=?',now)
 run('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET n=n+1',ip,now+60000)
 if(run('SELECT n FROM limits WHERE ip=?',ip)[0].n>12)return reply('操作频繁，请稍后再试',429)
 const form=await req.formData().catch(()=>null)
 if(!form)return reply('请检查填写内容',400)
 const get=k=>String(form.get(k)||'')
 const change=path==='/password'
 const name=change?session.name:get('name').trim().toLowerCase(),p=get('password')
 if(!/^[a-z0-9_]{3,32}$/.test(name))return reply('用户名请使用 3–32 位字母、数字或下划线',400)
 if(path==='/register'&&!validPassword(p))return reply(passwordHint,400)
 if(!p||p.length>128)return reply('用户名或密码错误',403)
 const next=get('next')
 const remember=change?session.remember!==0:get('remember')!=='0'
 const newKey=crypto.randomUUID(),newToken=await hash(newKey)
 const u=run('SELECT * FROM users WHERE name=?',name)[0]
 if(path==='/register'){
   const code=await hash(get('invite').trim())
   if(!e.INVITES.split(',').includes(code))return reply('请核对邀请码',400)
   const salt=crypto.randomUUID(),pw=await derive(p,salt,e)
   if(!run('INSERT OR IGNORE INTO users VALUES(?,?,?,?,0) RETURNING name',name,salt,pw,code).length)return reply('用户名或邀请码已使用',409)
 }else{
   const pw=await derive(p,u?.salt||e.SALT,e)
   if(!u||!crypto.subtle.timingSafeEqual(enc.encode(pw),enc.encode(u.pw)))return reply(change?'原密码不正确':'用户名或密码错误',403)
   if(change||u.temporary||!validPassword(p)){
     if(!validPassword(next))return reply('请设置 6–12 位新密码',change?400:428)
     if(next===p)return reply('新密码不能与原密码相同',400)
     const salt=crypto.randomUUID(),newHash=await derive(next,salt,e)
     if(change&&current()?.name!==name)return reply('请重新登录',401)
     if(!run('UPDATE users SET salt=?,pw=?,temporary=0 WHERE name=? AND pw=? RETURNING name',salt,newHash,name,u.pw).length)return reply('密码已经变更，请重新登录',409)
     run('DELETE FROM sessions WHERE name=?',name)
   }else if(!run('SELECT 1 FROM users WHERE name=? AND pw=?',name,u.pw).length)return reply('密码已经变更，请重新登录',409)
 }
 // Keep one live handle per cookie jar; explicit logout also removes it on the server.
 run('DELETE FROM sessions WHERE expires<=? OR token=?',Date.now(),token)
 clean()
 run('INSERT INTO sessions VALUES(?,?,?)',newToken,name,Date.now()+(remember?lifetime:shortLife))
 run('INSERT INTO devices VALUES(?,?,?,?,?)',newToken,crypto.randomUUID(),label,Date.now(),remember?1:0)
 return withSession('ok',newKey,remember)
}
