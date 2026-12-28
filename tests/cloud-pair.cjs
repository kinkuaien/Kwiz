const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
const worker=(await import('../private-site/worker/index.js')).default
let record,seq=0
const env={BUCKET:{get:()=>record,async put(key,body,{onlyIf}){
 const raw=await new Response(body).text()
 if(record?onlyIf.get('If-Match')!==record.httpEtag:!onlyIf.has('If-None-Match'))return null
 return record={httpEtag:'"'+ ++seq+'"',body:raw}
}}}
const browser=await chromium.launch({channel:'chrome'})
try{
async function device(){
 const p=await browser.newPage({viewport:{width:390,height:844}})
 p.setDefaultTimeout(5500)
 p.setDefaultNavigationTimeout(25000)
 p.on('pageerror',e=>console.log(e.message))
 await p.route('https://test/**',async route=>{
 const r=route.request()
 const res=await worker.fetch(new Request(r.url(),{method:r.method(),headers:{...r.headers(),'oai-authenticated-user-id':'test'},body:r.postData()||undefined}),env)
 await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})
 })
 await p.goto('https://test/')
 await p.waitForFunction(()=>window.cloudMessage==='已同步')
 return p
}
const a=await device(),b=await device()
console.log('initial',seq,record.body.length)
await a.evaluate(()=>start([0,1]))
await a.getByText('18种',{exact:true}).first().click()
await a.waitForTimeout(1100)
await b.evaluate(()=>cloudSync())
console.log(await b.evaluate(()=>[window.cloudMessage,Q[0].book,db.run?.scores,db.attempts?.length]))
assert(await b.evaluate(()=>Q[0].book&&db.run.scores[0]===false))
await a.evaluate(()=>exitStudy())
await a.waitForTimeout(750)
await b.evaluate(async()=>{await cloudSync();Q[0].book=false;save()})
await b.waitForTimeout(850)
await a.evaluate(()=>cloudSync())
assert.equal(await a.evaluate(()=>Q[0].book),false)
await Promise.all([a,b].map((p,i)=>p.evaluate(i=>{Q[i+2].book=true;save()},i)))
await a.waitForTimeout(1900)
for(const p of [a,b]){
 await p.evaluate(()=>cloudSync())
 assert(await p.evaluate(()=>Q[2].book&&Q[3].book&&validData(db)))
}
await a.context().setOffline(true)
await a.evaluate(()=>{Q[7].book=true;save()})
await a.waitForTimeout(600)
await a.context().setOffline(false)
await a.waitForTimeout(1000)
await b.evaluate(()=>cloudSync())
assert(await b.evaluate(()=>Q[7].book))
await a.evaluate(()=>{Q.push({bank:'验证',topic:'测试',title:'新增题',options:['对','错'],answer:'A'});save()})
await a.waitForTimeout(1100)
await a.reload()
await a.waitForFunction(()=>window.cloudMessage==='已同步')
await b.evaluate(()=>cloudSync())
for(const p of [a,b])assert.equal(await p.evaluate(()=>Q.filter(q=>q.title==='新增题').length),1)
await Promise.all([a,b].map((p,i)=>p.evaluate(i=>start([10+i]),i)))
await a.waitForTimeout(2200)
const data=JSON.parse(record.body).data
assert.deepEqual([...new Set([data.run,...data.suspended].map(r=>r.items[0]))].filter(i=>i>=10).sort(),[10,11])
console.log('pair passed',seq)
}finally{await browser.close()}
})()
