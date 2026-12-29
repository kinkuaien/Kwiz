// Exercises the exact two resources extracted from the unsigned IPA.
// The message sink stands in for UIKit. It cannot test system pickers or device signing.
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const {webkit}=require('playwright')
const root=path.resolve(__dirname,'..')
const name=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/name="application-name" content="(Kwiz \d+\.\d+\.\d+)"/)[1]
const ipa=path.join(root,'dist',name,name+'.ipa')
async function run(){
 const browser=await webkit.launch()
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'kwiz-bridge-'))
 const errors=[]
 try{
   execFileSync('unzip',['-q',ipa,'Payload/Kwiz.app/bridge.js','Payload/Kwiz.app/Kwiz.html','-d',tmp])
   const dir=path.join(tmp,'Payload','Kwiz.app')
   const p=await browser.newPage({viewport:{width:402,height:874},hasTouch:true,isMobile:true,locale:'zh-CN'})
   p.on('pageerror',e=>errors.push(e.message))
   // WebKit's global offline switch blocks even file URLs. Block every network
   // request explicitly while retaining file and blob access inside the package.
   await p.route(/^https?:/i,route=>{errors.push('unexpected network request');return route.abort('internetdisconnected')})
   p.setDefaultTimeout(9000)
   await p.addInitScript(()=>{
     window.messages=[]
     const handler=name=>({postMessage:data=>messages.push([name,data])})
     window.webkit={messageHandlers:{exportFile:handler('export'),appearance:handler('appearance'),studyCloud:handler('cloud')}}
   })
   const loadBridge=async()=>{
     await p.addScriptTag({path:path.join(dir,'bridge.js')})
     await p.evaluate(()=>kwizInsets([62,0,34,0]))
   }
   await p.goto(pathToFileURL(path.join(dir,'Kwiz.html')).href)
   await loadBridge()
   const snap=async label=>{if(process.env.QAT)await p.screenshot({path:path.join(process.env.QAT,'bridge-'+label+'.png')})}
   await p.waitForFunction(()=>kwizHost==='ios'&&Q.length===10)
   assert((await p.locator('header .brand').boundingBox()).y>=62)
   const nav=await p.locator('#tabs button').first().boundingBox()
   assert(nav.y+nav.height<=874-34+1)
   await snap('offline')
   assert.equal(await p.getByText('返回云题库',{exact:true}).count(),0)
    await p.evaluate(()=>switchDeviceLibrary())
   assert(await p.evaluate(()=>messages.some(([name])=>name==='cloud')))
   await p.locator('.custom-action').tap()
   await p.locator('#practiceForm [name=amount]').fill('3')
   await p.locator('#customStart').tap()
   await p.locator('.option').first().tap()
   if(await p.locator('#submitPick').isVisible())await p.locator('#submitPick').tap()
   await p.locator('#feedback').waitFor()
   const btn=await p.locator('.actions .primary').boundingBox()
   assert(btn&&btn.y+btn.height<=874-34+1)
   await snap('answer')
   await p.reload()
   await loadBridge()
   await p.locator('#feedback').waitFor()
   assert.equal(await p.evaluate(()=>db.attempts.length),1)
   await p.setViewportSize({width:874,height:402})
   await p.evaluate(()=>kwizInsets([0,62,21,62]))
   const head=await p.locator('.study-head').boundingBox()
   assert(head.x>=62-1&&head.x+head.width<=874-62+1)
   await snap('landscape')
   await p.evaluate(()=>{exitStudy();go('备份');downloadBackup()})
   await p.waitForFunction(()=>messages.some(([name])=>name==='export'))
   assert.deepEqual(await p.evaluate(()=>{
     const file=messages.find(([name])=>name==='export')[1]
     const content=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.data),c=>c.charCodeAt(0))))
     return [file.name.endsWith('.json'),content.data.questions.length,content.data.attempts.length]
   }),[true,10,1])
   await p.setViewportSize({width:402,height:874})
   await p.evaluate(()=>{kwizInsets([62,0,34,0]);go('首页');setUiStyle('elegant');modal.close()})
   await p.waitForFunction(()=>messages.filter(x=>x[0]==='appearance').at(-1)[1]==='dark')
   await snap('elegant')
   assert.deepEqual(errors,[])
   console.log('✓ '+name+' IPA 内置 HTML 和桥接脚本在 WebKit 断网环境通过，横竖屏、底部安全区、单击开练、重载续练、导出数据与切换云端消息符合预期')
 }finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
}
run().catch(e=>{console.error(e);process.exitCode=1})
