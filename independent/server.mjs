import {accounts} from './accounts.mjs'
import {DurableObject} from 'cloudflare:workers'
import {html,guest,reader,drafts} from './bundle.js'
const owner='demo_owner'
export class Library extends DurableObject {
  async fetch(req){
    const sql=this.ctx.storage.sql
    if(new URL(req.url).pathname!=="/sync")return accounts(req,sql,this.env)
    sql.exec('CREATE TABLE IF NOT EXISTS library(id INTEGER PRIMARY KEY, version TEXT, content BLOB)')
    const bytes=req.method==='PUT'?new Uint8Array(await req.arrayBuffer()):null
    const tag=sql.exec('SELECT version FROM library WHERE id=0').toArray()[0]?.version
    if(!bytes){
      if(!tag)return new Response(null,{status:204})
      if(req.headers.get('If-None-Match')?.replace(/^W\//,'')===tag)return new Response(null,{status:304})
      const chunks=sql.exec('SELECT content FROM library ORDER BY id').toArray()
      return new Response(new Blob(chunks.map(c=>c.content)),{headers:{'Content-Type':'application/json',ETag:tag}})
    }
    if(req.headers.get('If-Match')?.replace(/^W\//,'')!==(tag||'new'))return new Response(null,{status:412})
    const version='"'+crypto.randomUUID()+'"'
    this.ctx.storage.transactionSync(()=>{
      sql.exec('DELETE FROM library')
      for(let pos=0;pos<bytes.length;pos+=500000)
        sql.exec('INSERT INTO library VALUES (?,?,?)',pos,version,bytes.slice(pos,pos+500000).buffer)
    })
    return new Response(null,{headers:{ETag:version}})
  }
}
const reply=(msg,status=200)=>new Response(msg,{status})
async function handle(req,env){
 const url=new URL(req.url),path=url.pathname
 const auth=env.LIBRARY.getByName('accounts')
 if(req.method!=='GET'&&req.headers.get('Origin')!==url.origin)return reply('',403)
 if((['/login','/register','/logout','/revoke','/password'].includes(path)&&req.method==='POST')||
    (path==='/devices'&&req.method==='GET'))return auth.fetch(req)
 const check=await auth.fetch(new Request(url.origin+'/who',{headers:req.headers}))
 const user=await check.text()
 const result=await serve(req,env,url,path,user)
 // Carry the renewed host cookie through sync reads (including 304) as well as navigation.
 const renew=check.headers.get('Set-Cookie')
 if(!renew)return result
 const response=new Response(result.body,result)
 response.headers.set('Set-Cookie',renew)
 return response
}
async function serve(req,env,url,path,user){
 if(path==='/'&&req.method==='GET'){
  const source=user?html.replace('data-account="__KWIZ_USER__"','data-account="'+user+'"')
    .replace('<!-- KWIZ:READER -->',()=>user===owner?reader:''):guest
  return new Response(source,{headers:{'Content-Type':'text/html;charset=utf-8'}})
 }
 // No public asset fallback. Resolve a page from a validated session and bounded numeric IDs.
 if(path.startsWith('/reference/')||path==='/proof'){
  if(!user)return reply('',401)
  if(user!==owner||req.headers.get('X-Account')!==user)return reply('',403)
  if(path==='/proof'&&req.method==='GET')return new Response(drafts,{headers:{'Content-Type':'application/json;charset=utf-8'}})
  const ref=/^\/reference\/([012])\/([1-9]\d{0,2})$/.exec(path)
  if(req.method!=='GET'||!ref||Number(ref[2])>[289,175,340][Number(ref[1])])return reply('',404)
  if(!reader)return reply("",404)
  const page=await env.PAGES.fetch(new Request(url.origin+'/'+ref[1]+'-'+ref[2]+'.jpg'))
  if(page.status!==200||!page.headers.get('Content-Type')?.startsWith('image/jpeg'))return reply('',404)
  return new Response(page.body,{headers:{'Content-Type':'image/jpeg','Content-Disposition':'inline'}})
 }
 if(path==='/session'&&req.method==='GET'){
   return user&&req.headers.get('X-Account')===user?new Response(null,{status:204}):reply('',401)
 }
 if(path!=='/sync')return reply('',404)
 if(!user||req.headers.get('X-Account')!==user)return reply('',401)
 if(req.method==='PUT'){
  if(req.headers.get('X-Kwiz')!=='1'||!req.headers.has('If-Match'))return reply('',403)
  const data=await req.clone().json().catch(()=>null)
  if(data?.kwiz!==2||!Array.isArray(data.data?.questions))return reply('',400)
 }else if(req.method!=='GET')return reply('',405)
 return env.LIBRARY.getByName(user===owner?'personal':'user:'+user).fetch(req)
}
export default {async fetch(req,env){
 const raw=await handle(req,env);const res=new Response(raw.body,raw);res.headers.set("Cache-Control","private,no-store");res.headers.set("Referrer-Policy","same-origin");res.headers.set("X-Frame-Options","DENY")
 res.headers.set('X-Content-Type-Options','nosniff')
 res.headers.set('Cross-Origin-Resource-Policy','same-origin')
 return res
}}
