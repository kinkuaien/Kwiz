// READ-ONLY on the private service. Use a fresh guest context, never POST credentials.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {chromium,webkit}=require('playwright')
const host='https://kwiz.example.invalid'
const name=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8').match(/name="application-name" content="([^"]+)"/)[1]
async function check(engine){
 const browser=await (engine===webkit?engine.launch():engine.launch({channel:'chrome'}))
 const errors=[]
 try{
  const mobile=engine===webkit
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:920},isMobile:mobile,hasTouch:mobile,locale:'zh-CN'})
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(14000)
  p.setDefaultNavigationTimeout(45000)
  await p.route('**/*',route=>{
    const req=route.request()
    if(req.method()==='GET'&&new URL(req.url()).origin===host)return route.continue()
    errors.push('Unexpected network request')
    return route.abort()
  })
  const snap=async view=>{
    if(process.env.QAT)await p.screenshot({path:path.join(process.env.QAT,'live-'+engine.name()+'-'+view+'.png')})
  }
  const res=await p.goto(host+'/')
  assert.equal(res.status(),200)
  assert.match(res.headers()['cache-control'],/no-store/)
  const data=await p.evaluate(()=>[document.querySelector('[name=application-name]')?.content,kwizHost,typeof window.kwizReader,typeof window.kwizProof,Q.length,db.attempts?.length||0])
  assert.deepEqual(data,[name,'guest','undefined','undefined',10,0])
  assert(!(await res.text()).includes('生化通关 880'))
  await snap('home')
  await p.getByText('登录',{exact:true}).first().click()
  assert(await p.locator('#accountForm [name=keep]').isChecked())
  await p.locator('#switchAccount').click()
  assert.equal(await p.locator('#accountForm [name=password]').getAttribute('pattern'),'.{6,12}')
  assert.equal(await p.locator('#accountForm [name=invite]').isVisible(),true)
  await p.locator('#closeAccount').click()
  await p.locator('.custom-action').click()
  await p.locator('#practiceForm [name=amount]').fill('3')
  await p.locator('#customStart').click()
  await p.waitForFunction(()=>page==='练习'&&db.run?.items.length>0,{},{timeout:3000}).catch(async e=>{
    console.log(engine.name(),await p.evaluate(()=>[page,modal.open,db.run?.pos,db.run?.items.length,$('practiceHint')?.textContent,$('practiceForm')?.checkValidity(),document.activeElement?.id]),errors)
    await snap('blocked')
    throw e
  })
  await p.locator('#crossButton').click()
  await p.locator('.option').first().click()
  assert.equal(await p.locator('.option.excluded').count(),1)
  await p.locator('#crossButton').click()
  await p.locator('.option').nth(1).click()
  if(await p.locator('#submitPick').isVisible())await p.locator('#submitPick').click()
  await p.locator('#feedback').waitFor()
  await snap('answer')
  await p.reload()
  assert.deepEqual(await p.evaluate(()=>[db.run.items.length,db.attempts.length,!!db.run.scores.length]),[3,1,true])
  await p.evaluate(()=>{exitStudy();setUiStyle('elegant');modal.close()})
  await p.reload()
  await p.locator('.elegant-tile').first().waitFor()
  await snap('elegant')
  const result=await p.evaluate(async()=>{
    const paths=['/sync','/session','/devices','/proof','/reference/0/5','/reference/1/175','/reference/2/340','/0-5.jpg','/1-175.jpg','/2-340.jpg','/bank.json','/review.json']
    return Promise.all(paths.map(async path=>{
      const res=await fetch(path,{cache:'no-store'})
      return [res.status,res.headers.get('Cache-Control')?.includes('no-store')]
    }))
  })
  assert.deepEqual(result,[401,401,401,401,401,401,401,404,404,404,404,404].map(n=>[n,true]))
  assert.deepEqual(errors,[])
  console.log('✓',engine.name(),name,'游客、账号入口、答题、刷新续练、主题、12 个匿名权限检查，无写入请求')
 }finally{await browser.close()}
}
;(async()=>{for(const e of (process.argv.includes('webkit')?[webkit]:[chromium,webkit]))await check(e)})().catch(e=>{console.error(e);process.exitCode=1})
