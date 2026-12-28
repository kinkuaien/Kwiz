import assert from 'node:assert/strict'
import worker from '../private-site/server.mjs'
const objects=new Map()
const env={BUCKET:{
 get:key=>objects.get(key),
 async put(key,body,{onlyIf}){
  const old=objects.get(key)
  if(onlyIf.has('If-None-Match')?old:old?.httpEtag!==onlyIf.get('If-Match'))return null
  const record={body:await new Response(body).text(),httpEtag:'"'+crypto.randomUUID()+'"'}
  objects.set(key,record)
  return record
 }
}}
const request=(id,version,origin='https://example.test')=>worker.fetch(new Request('https://example.test/sync',{
 method:version?'PUT':'GET',
 headers:{'oai-authenticated-user-id':id,'If-Match':version||'','X-Kwiz':'1',Origin:origin},
 body:version?'{"kwiz":1}':undefined
}),env)
assert.equal((await request('')).status,401)
assert.equal((await request('A','new','https://other.test')).status,403)
const saved=await request('A','new')
assert.equal(saved.status,200)
assert.equal((await request('B')).status,204)
assert.equal(await (await request('A')).text(),'{"kwiz":1}')
assert.equal((await request('A','new')).status,412)
const tag=saved.headers.get('ETag')
assert.equal((await request('A',tag)).status,200)
assert.equal((await request('A',tag)).status,412)
console.log('Private sync mock passed')
