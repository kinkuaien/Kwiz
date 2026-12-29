const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage({ignoreHTTPSErrors:true})
 p.setDefaultTimeout(6000)
 p.setDefaultNavigationTimeout(25000)
 p.on('pageerror',e=>console.log(e.message))
 await p.goto('https://localhost:8799/')
 assert.equal(await p.evaluate(()=>Q.length),10)
 await p.getByText('注册',{exact:true}).click()
 for(const [k,v] of Object.entries({name:'test9',password:'test-only-12',invite:'testcode9'}))await p.locator('#accountForm [name='+k+']').fill(v)
 await p.locator('#accountForm .primary').click()
 await p.waitForFunction(()=>window.cloudMessage==='已同步')
 assert.equal(await p.evaluate(()=>Q.length),process.env.KWIZ_INCLUDE_COURSE==="1"?1776:10)
 assert.deepEqual(await p.evaluate(async()=>[typeof window.kwizProof,(await fetch('/proof',{headers:{'X-Account':kwizUser}})).status]),['undefined',403])
 const statuses=await p.evaluate(async()=>{
 const f=new FormData()
 f.set('name','second');f.set('password','test-only-12');f.set('invite','testcode9')
 return [(await fetch('/register',{method:'POST',body:f})).status,(await fetch('/sync',{headers:{'X-Account':'other'}})).status]
 })
 assert.deepEqual(statuses,[409,401])
 assert.deepEqual(await p.evaluate(async()=>[
  typeof window.kwizReader,(await fetch('/reference/0/5',{headers:{'X-Account':kwizUser}})).status,
  (await fetch('/0-5.jpg')).status
 ]),['undefined',403,404])
 if(process.env.KWIZ_INCLUDE_COURSE!=="1"){
  const b=await browser.newPage({ignoreHTTPSErrors:true,viewport:{width:390,height:844}})
  await b.goto('https://localhost:8799/')
  await b.getByText('登录',{exact:true}).first().click()
  await b.locator('#accountForm [name=name]').fill('test9')
  await b.locator('#accountForm [name=password]').fill('test-only-12')
  await b.locator('#accountForm .primary').click()
  await b.waitForFunction(()=>window.cloudMessage==='已同步')
  for(const [a,other,i] of [[p,b,0],[b,p,1]]){
    await a.evaluate(i=>{
      start([i])
      db.run.pick=db.run.picks[0]=[...displayOptions(db.run,0)].find(c=>c!==Q[i].answer)
      submitPick()
      exitStudy()
    },i)
    await a.evaluate(()=>window.cloudSync())
    await other.evaluate(()=>window.cloudSync())
    await other.waitForFunction(n=>db.attempts?.length===n,i+1,{timeout:12000})
    assert.equal(await other.evaluate(()=>new Set(Q.map(q=>q.bioId)).size),10)
  }
  console.log('Desktop and mobile demo sync passed')
 }
 await p.getByRole('button',{name:'退出登录',exact:true}).click()
 await p.waitForFunction(()=>document.documentElement.dataset.host==="guest"&&typeof Q!=="undefined"&&Q.length===10)
 console.log('passed')
 }finally{await browser.close()}
})()
