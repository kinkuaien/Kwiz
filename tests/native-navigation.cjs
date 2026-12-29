// Exercise the packaged bridges against the actual embedded pages, without a user profile.
// SDK-specific view rendering is verified separately on simulators.
const {chromium,webkit}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {pathToFileURL}=require('node:url')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const version=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/name="application-name" content="Kwiz (\S+)"/)[1]
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'kwiz-navigation-'))
async function exercise(engine){
 const ios=engine===webkit
 const errors=[]
 const browser=await(ios?webkit.launch():chromium.launch({channel:'chrome'}))
 try{
  for(const pad of [false,true]){
    const title=(!ios&&pad?'Kwiz HD ':'Kwiz ')+version
    const pkg=path.join(root,'dist',title,title+(ios?'.ipa':'.apk'))
    const extract=name=>execFileSync('unzip',['-p',pkg,(ios?'Payload/Kwiz.app/':'assets/')+name],{maxBuffer:4*1024*1024,encoding:'utf8'})
    const bridge=extract('bridge.js'),html=extract('Kwiz.html')
    const agent=(ios?pad?'KwizPad':'KwizApp':pad?'KwizHD':'KwizAndroid')+'/'+version
    const p=await browser.newPage({viewport:pad?{width:820,height:1180}:{width:390,height:844},hasTouch:true,isMobile:true,locale:'zh-CN',userAgent:'Mozilla/5.0 '+agent})
    p.setDefaultTimeout(15000)
    p.on('pageerror',e=>errors.push(agent+' '+e.message))
    const local='https://appassets.androidplatform.net/Kwiz.html'
    await p.route(/^https?:/,route=>{
      if(!ios&&route.request().url()===local)return route.fulfill({contentType:'text/html; charset=utf-8',body:html})
      errors.push('unexpected traffic')
      return route.abort()
    })
    if(ios){
      const page=path.join(tmp,'offline-'+Number(pad)+'.html')
      fs.writeFileSync(page,html)
      await p.addInitScript(()=>{
        window.sent=[]
        const recorder=kind=>({postMessage:data=>sent.push({kind,...data})})
        window.webkit={messageHandlers:{kwizNav:recorder('nav'),kwizReady:recorder('ready'),appearance:recorder('mode'),studyCloud:recorder('cloud')}}
      })
      await p.goto(pathToFileURL(page).href)
      await p.addScriptTag({content:bridge})
      await p.waitForFunction(()=>sent.filter(x=>x.kind==='ready').length===1)
      await p.evaluate(()=>kwizInsets([33,0,23,0]))
    }else{
      await p.goto(local)
      assert.equal(await p.evaluate(bridge),true)
      await p.evaluate(()=>{
        window.sent=[]
        const pair=new MessageChannel()
        window.nativeEnd=pair.port1
        nativeEnd.onmessage=e=>sent.push(JSON.parse(e.data))
        window.postMessage('kwiz-bridge-v1',location.origin,[pair.port2])
      })
      await p.waitForFunction(()=>sent.some(m=>m.kind==='ready'))
    }
    assert.deepEqual(await p.evaluate(()=>[tabletMode,androidApp,Q.length]),[pad,!ios,10])
    assert.equal(await p.getByText('返回云题库',{exact:true}).count(),0)
    await p.evaluate(()=>switchDeviceLibrary())
    await p.waitForFunction(ios=>sent.some(m=>m.kind===(ios?'cloud':'switch')),ios)
    if(ios){
      const state=async(visible,rail,selected,count=5)=>{
        await p.waitForFunction(([v,r,s,c])=>{
          const m=sent.filter(x=>x.kind==='nav').at(-1)
          return m&&m.visible===v&&m.rail===r&&m.selected===s&&m.count===c&&
            document.documentElement.hasAttribute('data-native-deck')===v
        },[visible,rail,selected,count])
        if(visible)assert(!await p.locator('#tabs').isVisible(),'duplicate glass controls')
      }
      await state(true,pad,0)
      await p.evaluate(()=>kwizSelectTab(3))
      await state(true,pad,3)
      assert.equal(await p.evaluate(()=>page),'知识库')
      await p.evaluate(()=>appearance())
      await state(false,pad,3)
      await p.evaluate(()=>{kwizSelectTab(2);modal.close()})
      await state(true,pad,3)
      await p.evaluate(()=>{
        const field=document.createElement('input')
        field.id='keyboardProbe'
        document.body.append(field)
        Object.defineProperty(visualViewport,'height',{value:innerHeight-275,configurable:true})
        field.focus()
        visualViewport.dispatchEvent(new Event('resize'))
      })
      await state(false,pad,3)
      await p.evaluate(()=>{
        delete visualViewport.height
        document.getElementById('keyboardProbe').remove()
        visualViewport.dispatchEvent(new Event('resize'))
      })
      await p.setViewportSize({width:400,height:745})
      await state(true,false,3)
      if(pad){
        await p.evaluate(()=>{kwizInsets([75,0,10,0]);kwizSelectTab(0)})
        assert((await p.locator('.site-header .brand').first().boundingBox()).y>=75)
        await p.evaluate(()=>start([0,1]))
        const exit=p.locator('[aria-label="保存退出"]').first()
        assert((await exit.boundingBox()).y>=75)
        await exit.tap()
        await p.evaluate(()=>{kwizInsets([32,0,20,0]);kwizSelectTab(3)})
        await state(true,false,3)
      }
      await p.setViewportSize({width:870,height:395})
      await state(false,false,3)
      assert(await p.locator('#tabs').isVisible(),'compact landscape fallback missing')
      await p.setViewportSize({width:430,height:830})
      await state(true,false,3)
      await p.evaluate(()=>{kwizSelectTab(0);setUiStyle('elegant');modal.close()})
      await state(true,false,0,6)
      await p.evaluate(()=>kwizSelectTab(5))
      await state(true,false,5,6)
      assert.equal(await p.evaluate(()=>page),'设置')
      await p.evaluate(()=>{kwizSelectTab(0);start([0,1])})
      await state(false,false,-1,6)
      await p.evaluate(()=>exitStudy())
      await state(true,false,0,6)
    }else{
      await p.evaluate(()=>nativeEnd.postMessage('dark'))
      await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark'&&preferredTheme()==='auto')
      await p.evaluate(()=>{appearance();changeDisplay('theme','light');kwizAndroid.systemBack();nativeEnd.postMessage('dark')})
      assert.equal(await p.evaluate(()=>preferredTheme()),'light')
      // Older Android WebViews sometimes repaint the calendar with the layer above it
      // on landscape phones. Both heights need independently painted home sections.
      const savedViewport=p.viewportSize()
      for(const [width,height] of [[816,386],[1280,800],[720,498]]){
        await p.setViewportSize({width,height})
        const view=await p.evaluate(()=>{
          const hero=document.querySelector('.home-intro .hero'),calendar=document.querySelector('.home-intro .week')
          return [getComputedStyle(hero).contain,getComputedStyle(calendar).isolation,
            document.querySelectorAll('.home-intro .week').length,
            calendar.getBoundingClientRect().right<=innerWidth+1,
            document.documentElement.scrollWidth<=innerWidth+1]
        })
        assert.deepEqual(view,['paint','isolate',1,true,true],agent+' '+width+'x'+height)
      }
      await p.setViewportSize(savedViewport)
      if(!pad){
        await p.evaluate(()=>nativeEnd.postMessage('keyboard-open'))
        await p.locator('#tabs').waitFor({state:'hidden'})
        await p.evaluate(()=>nativeEnd.postMessage('keyboard-closed'))
        await p.locator('#tabs').waitFor()
      }
      assert.equal(await p.evaluate(()=>kwizAndroid.systemBack()),false)
      await p.evaluate(()=>{start([0,2]);choose('A');kwizAndroid.systemBack()})
      await p.waitForFunction(()=>page==='首页')
      assert.equal(await p.evaluate(()=>kwizAndroid.systemBack()),false)
      await p.evaluate(()=>downloadBackup())
      await p.waitForFunction(()=>sent.some(m=>m.kind==='finish'))
      const captured=await p.evaluate(()=>sent.filter(m=>['begin','chunk','finish'].includes(m.kind)))
      assert(captured[0].name.endsWith('.json'))
      const bytes=Buffer.concat(captured.slice(1,-1).map(m=>Buffer.from(m.data,'base64')))
      assert.equal(bytes.length,captured[0].size)
      assert.equal(JSON.parse(bytes).data.attempts.length,1)
      assert.equal(JSON.parse(bytes).data.questions.length,10)
      await p.evaluate(()=>go('备份'))
      const input=p.locator('#app input[type=file]')
      await input.setInputFiles({name:captured[0].name,mimeType:'application/json',buffer:bytes})
      await p.locator('#restoreInfo button').waitFor()
      if(!pad){
        const r=await p.locator('#restoreInfo button').boundingBox()
        const d=await p.locator('#tabs').boundingBox()
        assert(r.y+r.height<=d.y+1,'backup confirmation obscured')
      }
    }
    assert.deepEqual(errors,[])
    console.log('✓ '+agent+' 内置页、切换题库、'+(ios?'主导航、弹窗和窗口缩放':'外观、系统返回和备份读写'))
    await p.close()
  }
 }finally{await browser.close()}
}
;(async()=>{try{await exercise(chromium);await exercise(webkit)}finally{fs.rmSync(tmp,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1})
