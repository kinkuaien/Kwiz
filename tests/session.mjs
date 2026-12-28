// Exercise the actual account handler with an in-memory SQLite DB and a clock.
// No deployed URLs, end-user credentials, or persistent browser data are used.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createHash,timingSafeEqual,pbkdf2Sync,randomUUID} from 'node:crypto'
import {accounts,lifetime} from '../independent/accounts.mjs'
if(!crypto.subtle.timingSafeEqual)Object.defineProperty(crypto.subtle,'timingSafeEqual',{value:timingSafeEqual})
const day=86400000
const digest=s=>createHash('sha256').update(s).digest('hex')
const newUser={name:'student7',invite:'test-invite',password:'test77'}
function create(t){
  let now=Date.UTC(2026,1,1)
  t.mock.method(Date,'now',()=>now)
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const sql={exec(q,...values){return {toArray:()=>db.prepare(q).all(...values)}}}
  const e={FIRST:'fake',ACCESS:randomUUID(),SALT:'local',INVITES:[digest(newUser.invite),digest('invite-b')].join(',')}
  function send(route,form=null,cookie='',name=newUser.name,device=''){
    const headers={'Cookie':cookie,'X-Account':name,'X-Device':device,'User-Agent':'KwizApp/test'}
    const req=new Request('https://test.invalid/'+route,form?{method:'POST',headers,body:new URLSearchParams(form)}:{headers})
    return accounts(req,sql,e)
  }
  function legacy(password){
    const salt=randomUUID(),pw=pbkdf2Sync(password+e.ACCESS,salt,100000,32,'sha256').toString('hex')
    db.prepare('UPDATE users SET pw=?,salt=?,temporary=0 WHERE name=?').run(pw,salt,newUser.name)
  }
  return {db,send,legacy,pass:milliseconds=>now+=milliseconds}
}
const value=r=>r.headers.get('set-cookie')?.split(';')[0]
test('注册按 6–12 个字符检查，拒绝过短和过长，校验失败不占用邀请码',async t=>{
  const {send}=create(t)
  for(const password of ['12345','1234567890123',''])assert.equal((await send('register',{...newUser,password})).status,400)
  assert.equal((await send('register',newUser)).status,200)
  const second={name:'student8',invite:'invite-b',password:'试验🚃ab7654321'}
  assert.equal(Array.from(second.password).length,12)
  assert.equal((await send('register',second)).status,200)
  assert.equal((await send('login',second)).status,200)
})
test('保持登录超过一年会续期，重复访问不反复换票，退出后立即失效',async t=>{
  const {send,pass,db}=create(t)
  const login=await send('register',newUser)
  const cookie=value(login),header=login.headers.get('set-cookie')
  assert(header.startsWith('__Host-user=')&&!header.includes('Domain='))
  assert.match(header,/Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=34560000/)
  assert.equal(lifetime,400*day)
  assert(!db.prepare('SELECT token FROM sessions').get().token.includes(cookie.split('=')[1]))
  assert.equal(value(await send('who',null,cookie)),undefined)
  for(let i=0;i<3;i++){
    pass(399*day)
    const check=await send('who',null,cookie)
    assert.equal(await check.text(),newUser.name)
    assert.equal(value(check),cookie)
    assert.equal(value(await send('who',null,cookie)),undefined)
    assert.equal(db.prepare('SELECT expires FROM sessions').get().expires,Date.now()+lifetime)
  }
  const logout=await send('logout',{},cookie)
  assert.match(logout.headers.get('set-cookie'),/Max-Age=0$/)
  assert.equal(await (await send('who',null,cookie)).text(),'')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM devices').get().n,0)
})
test('旧版仍有效的 30 天会话原地升级，失效会话不能被续期',async t=>{
  const {send,db,pass}=create(t)
  const cookie=value(await send('register',newUser))
  db.exec('DELETE FROM devices')
  db.prepare('UPDATE sessions SET expires=?').run(Date.now()+30*day)
  const check=await send('who',null,cookie)
  assert.equal(value(check),cookie)
  assert.equal(await check.text(),newUser.name)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM devices').get().n,1)
  pass(lifetime+1)
  const denied=await send('who',null,cookie)
  assert.equal(value(denied),undefined)
  assert.equal(await denied.text(),'')
})
test('公用设备只领会话 Cookie，12 小时后不能继续使用',async t=>{
  const {send,pass}=create(t)
  const r=await send('register',{...newUser,remember:'0'})
  const cookie=value(r)
  assert.doesNotMatch(r.headers.get('set-cookie'),/Max-Age|Expires/)
  pass(11*3600000)
  const who=await send('who',null,cookie)
  assert.equal(await who.text(),newUser.name)
  assert.equal(value(who),undefined)
  pass(3600001)
  assert.equal((await send('devices',null,cookie)).status,401)
})
test('设备列表隔离，远端退出和修改密码都撤销相应会话，修改密码后本机保留登录',async t=>{
  const {send}=create(t)
  const one=value(await send('register',newUser)),two=value(await send('login',newUser))
  const unrelated=value(await send('register',{...newUser,name:'other',invite:'invite-b'}))
  const list=await(await send('devices',null,one)).json()
  assert.equal(list.length,2)
  assert(list[0].active&&!list[1].active)
  assert(list.every(d=>!('token' in d)&&d.id&&d.label==='iPhone · Kwiz App'))
  assert.equal((await send('devices',null,one,'other')).status,401)
  assert.equal((await send('revoke',{},unrelated,'other',list[1].id)).status,404)
  assert.equal((await send('revoke',{},one,newUser.name,list[0].id)).status,404)
  assert.equal((await send('revoke',{},one,newUser.name,list[1].id)).status,200)
  assert.equal(await (await send('who',null,two)).text(),'')
  const third=value(await send('login',newUser))
  const replacement={password:newUser.password,next:'newsecret777'}
  assert.equal((await send('password',{...replacement,next:'12345'},one)).status,400)
  assert.equal((await send('password',{...replacement,next:'1234567890123'},one)).status,400)
  assert.equal((await send('password',{...replacement,password:'wrong7'},one)).status,403)
  const r=await send('password',replacement,one)
  assert.equal(r.status,200)
  const changed=value(r)
  assert.notEqual(changed,one)
  assert.equal(await(await send('who',null,one)).text(),'')
  assert.equal(await(await send('who',null,third)).text(),'')
  assert.equal(await(await send('who',null,changed)).text(),newUser.name)
  assert.equal(await(await send('who',null,unrelated)).text(),'other')
  assert.equal((await send('login',newUser)).status,403)
  assert.equal((await send('login',{...newUser,password:replacement.next})).status,200)
})
test('旧长密码可先验证再换新密码，无需重新注册',async t=>{
  const {send,legacy}=create(t)
  await send('register',newUser)
  const before={name:newUser.name,password:'previous-testing-password'}
  legacy(before.password)
  const first=await send('login',before)
  assert.equal(first.status,428)
  assert.equal(value(first),undefined)
  assert.equal((await send('login',{...before,next:'new777'})).status,200)
  assert.equal((await send('login',{name:newUser.name,password:'new777'})).status,200)
})
