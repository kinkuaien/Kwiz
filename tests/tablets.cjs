// Resize a running tablet window without a reload, including narrow iPad split view.
const {chromium,webkit}=require('playwright')
const path=require('node:path'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const url=pathToFileURL(process.env.KWIZ_PAGE||path.join(root,'index.html')).href
const sizes=[[768,1024],[820,1180],[1024,768],[1194,834],[1366,1024],[1280,800],[800,1280],[960,600],[720,900],[600,900],[390,844],[705,521]]
const problems=[]
async function run(engine){
 const browser=await(engine===webkit?webkit.launch():chromium.launch({channel:'chrome'}))
 const id=engine.name()
 let checks=0
 try{
  for(const style of ['classic','elegant']){
   const p=await browser.newPage({viewport:{width:820,height:1180},locale:'zh-CN',isMobile:true,hasTouch:true,
     userAgent:engine===webkit?'Mozilla/5.0 (iPad; CPU OS 27_2 like Mac OS X) AppleWebKit/605.1.15 KwizPad/test':'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36 KwizHD/test'})
   p.setDefaultTimeout(14000)
   p.on('pageerror',e=>problems.push([id,style,e.message]))
   await p.addInitScript(style=>localStorage.setItem('kwiz-ui-style',style),style)
   await p.goto(url)
   await p.evaluate(()=>{
    document.documentElement.style.setProperty('--top','25px')
    document.documentElement.style.setProperty('--bottom','22px')
   })
   assert(await p.evaluate(()=>tabletMode))
   const frame=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
   async function check(width,height,section){
    await frame()
    checks++
    const result=await p.evaluate(()=>{
      const bounds=el=>el.getBoundingClientRect()
      const issues=[]
      const wide=innerWidth>=701&&innerHeight>=520
      const rail=innerWidth>=760&&innerHeight>=520
      if(document.documentElement.scrollWidth>innerWidth+1)issues.push(['root',document.documentElement.scrollWidth-innerWidth])
      const selectors=['#tabs','.bank-card','.hero','.week','.sheet-controls','.sheet.panel','.actions','.filters','.knowledge-grid','.study-head','.study-side','.study-rail','.topic-card','.quick','.answer-sheet','.filters .row','.home-intro','.study-layout','.page-head','.accountBar','.manager .batch-bar']
      for(const n of document.querySelectorAll(selectors.join(','))){
        if(!n.clientWidth)continue
        if(n.scrollWidth>n.clientWidth+2)issues.push([n.className||n.id,n.scrollWidth-n.clientWidth])
      }
      if(!document.body.classList.contains('focused')){
        const r=bounds($('tabs'))
        if(wide&&(r.left<0||r.right>105||r.bottom>innerHeight-20||r.top<24))issues.push(['nav position',r.toJSON()])
        if(wide&&bounds(app).left<r.right)issues.push('rail over content')
        for(const b of $('tabs').children){
          const f=bounds(b)
          if(f.width<44||f.height<44||document.elementFromPoint(f.x+f.width/2,f.y+f.height/2)?.closest('button')!==b)issues.push(['hit',b.textContent,f.x,f.y])
        }
      }else{
        const sheet=document.querySelector('.study-rail .sheet')
        if(!!sheet?.clientWidth!==rail)issues.push(['sheet width',sheet?.clientWidth,innerWidth])
        const box=bounds(document.querySelector('.question-box'))
        if(rail&&bounds(sheet).left<box.right)issues.push('sheet over question')
        const controls=bounds(document.querySelector('.actions'))
        if(controls.top<0||controls.bottom>innerHeight-20)issues.push(['actions',controls.top,controls.bottom])
      }
      return issues
    })
    if(result.length)problems.push([id,style,width,height,section,result])
    if(process.env.QAT&&((engine===webkit&&[768,1024,1194,820,720].includes(width))||(engine===chromium&&[1280,800,600].includes(width)))&&['首页','题库','答后','答题','知识库'].includes(section)){
      if(section==='首页')await p.waitForTimeout(350)
      await p.screenshot({path:path.join(process.env.QAT,['pad',id,style,width,section].join('-')+'.png')})
    }
   }
   const low=p.locator('#tabs button').nth(3),high=p.locator('#tabs button').first()
   const a=await high.boundingBox(),b=await low.boundingBox()
   await p.mouse.move(a.x+a.width/2,a.y+a.height/2)
   await p.mouse.down()
   await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8})
   await p.mouse.up()
   assert.equal(await p.evaluate(()=>page),'知识库')
   for(const [width,height] of sizes){
     await p.setViewportSize({width,height})
     for(const area of ['首页','题库','复习','知识库','统计','导入','备份']){
       await p.evaluate(area=>go(area),area)
       await check(width,height,area)
     }
   }
   await p.evaluate(()=>{go('首页');start([2,0,...Array.from({length:122},(_,i)=>i%10)]);choose('A')})
   for(const [width,height] of sizes){
     await p.setViewportSize({width,height})
     await check(width,height,'答题')
     assert.deepEqual(await p.evaluate(()=>[db.run.pos,db.run.pick]),[0,'A'])
   }
   await p.evaluate(()=>{choose('C');submitPick()})
   for(const [width,height] of sizes){
     await p.setViewportSize({width,height})
     await check(width,height,'答后')
     assert.deepEqual(await p.evaluate(()=>[db.run.pos,db.run.scores[0],db.attempts.length]),[0,true,1])
   }
   await p.setViewportSize({width:820,height:1180})
   await p.locator('.study-rail .numbers button').nth(4).tap()
   await p.waitForFunction(()=>db.run.pos===4)
   await p.setViewportSize({width:390,height:800})
   await p.locator('[aria-label="保存退出"]').first().tap()
   await p.locator('#tabs button').nth(3).tap()
   assert.equal(await p.evaluate(()=>page),'知识库')
   await p.close()
  }
  console.log(id,checks,'个平板状态，异常',problems.length)
 }finally{await browser.close()}
}
;(async()=>{for(const engine of [chromium,webkit])await run(engine);if(problems.length){console.error(JSON.stringify(problems));process.exitCode=1}})().catch(e=>{console.error(JSON.stringify(problems),e);process.exitCode=1})
