// Use a fresh local-cloud.cjs store after accounts.cjs and device-login.cjs.
// Never point a device test at a deployed user or a browser's daily profile.
const assert=require('node:assert/strict')
const {chromium,webkit}=require('playwright')
const host='https://localhost:8799'
async function run(){
  const clients=[],errors=[]
  const ready=p=>p.waitForFunction(()=>window.cloudMessage==='已同步'&&kwizUser==='test9')
  async function open(engine){
    const pad=engine===webkit
    const browser=await(pad?webkit.launch():chromium.launch({channel:'chrome'}))
    clients.push(browser)
    const p=await browser.newPage({locale:'zh-CN',ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
      viewport:pad?{width:820,height:1180}:{width:1280,height:800},
      userAgent:pad?'Mozilla/5.0 (iPad) AppleWebKit/605.1.15 KwizPad/test':
                    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Safari/537.36 KwizHD/test'})
    p.on('pageerror',e=>errors.push(e.message))
    await p.route(/^https?:/,route=>{
      if(new URL(route.request().url()).origin===host)return route.continue()
      errors.push('Non-local request')
      return route.abort()
    })
    p.setDefaultTimeout(32000)
    await p.goto(host+'/')
    await p.locator('.login-cta').first().tap()
    const form=p.locator('#accountForm')
    await form.locator('[name=name]').fill('test9')
    await form.locator('[name=password]').fill('new777')
    await form.locator('.primary').tap()
    await ready(p)
    assert.deepEqual(await p.evaluate(()=>[tabletMode,androidApp,Q.length,!!window.kwizReader,!!window.kwizProof]),[true,!pad,1776,false,false])
    return p
  }
  async function bounds(p,wide){
    await p.waitForFunction(wide=>{
      const sheet=document.querySelector('.study-rail .sheet')
      return !!sheet?.offsetWidth===wide&&document.documentElement.scrollWidth<=innerWidth+1
    },wide)
  }
  try{
    const pad=await open(webkit)
    const hd=await open(chromium)
    const before=await pad.evaluate(()=>db.attempts?.length||0)
    const labels=await hd.evaluate(async()=> (await (await fetch('/devices',{headers:{'X-Account':kwizUser}})).json()).map(d=>d.label))
    assert(labels.includes('iPad · Kwiz App')&&labels.includes('Android · Kwiz HD'))
    await pad.evaluate(()=>start([0,1,2]))
    await bounds(pad,true)
    await pad.setViewportSize({width:390,height:845})
    await bounds(pad,false)
    const wrong=await pad.evaluate(()=>[...displayOptions(db.run,0)].find(c=>c!==Q[0].answer))
    await pad.locator('.option[data-letter="'+wrong+'"]').tap()
    if(await pad.locator('#submitPick').isVisible())await pad.locator('#submitPick').tap()
    await pad.locator('#feedback').waitFor()
    await pad.setViewportSize({width:1180,height:820})
    await bounds(pad,true)
    assert.deepEqual(await pad.evaluate(()=>[db.run.pos,db.attempts.length,!!Q[0].book]),[0,before+1,true])
    await pad.locator('.study-rail .numbers button').nth(1).tap()
    await pad.waitForFunction(()=>db.run.pos===1)
    await pad.locator('[aria-label="保存退出"]').first().tap()
    // Only the apps' own timers and online / focus handlers may transfer these changes.
    await hd.waitForFunction(n=>db.run?.pos===1&&db.attempts?.length===n&&Q[0].book,before+1)
    await ready(hd)
    console.log('✓ iPad 宽窄切换不丢作答，安卓 HD 自动收到错题和练习位置')
    await hd.context().setOffline(true)
    await hd.evaluate(()=>go('练习'))
    await bounds(hd,true)
    const correct=await hd.evaluate(()=>Q[1].answer)
    await hd.locator('.option[data-letter="'+correct+'"]').tap()
    if(await hd.locator('#submitPick').isVisible())await hd.locator('#submitPick').tap()
    await hd.locator('#feedback').waitFor()
    await hd.setViewportSize({width:800,height:1280})
    await bounds(hd,true)
    await hd.locator('[aria-label="保存退出"]').first().tap()
    assert.deepEqual(await hd.evaluate(()=>[db.attempts.length,!!window.cloudExpired]),[before+2,false])
    await hd.context().setOffline(false)
    await pad.waitForFunction(n=>db.attempts?.length===n&&db.run?.scores[1],before+2)
    for(const p of [pad,hd]){
      await ready(p)
      await p.reload()
      await ready(p)
      assert.deepEqual(await p.evaluate(()=>[db.attempts.length,db.run.pos,!!Q[0].book,!!db.run.scores[1],validData(db)]),[before+2,1,true,true,true])
    }
    assert.deepEqual(errors,[])
    console.log('✓ HD 断网判分、旋转、重连后 iPad 自动接收，双端刷新仍已登录且作答无重复')
  }finally{for(const browser of clients)await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
