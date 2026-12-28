// Extra layout checks for both styles, including short landscape and a simulated safe area.
// Use --audit to run axe-core in Chromium, or webkit to check WebKit layout.
const { chromium,webkit }=require('playwright')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const file=pathToFileURL(process.env.KWIZ_PAGE||path.resolve(__dirname,'../index.html')).href
const safari=process.argv.includes('webkit'), audit=process.argv.includes('--audit')
const viewports=[[320,568],[375,667],[390,844],[430,932],[844,390],[768,1024],[1280,800]]
async function main(){
  const browser=await (safari?webkit.launch():chromium.launch({channel:'chrome'}))
  let checks=0,violations=0,audits=0
  try{
    for(const style of ['classic','elegant']){
      for(const [width,height] of viewports){
        const isDark=[320,430,768,844].includes(width)
        const p=await browser.newPage({viewport:{width,height},colorScheme:isDark?'dark':'light',locale:'zh-CN',reducedMotion:'reduce',isMobile:width<1024,hasTouch:width<1024})
        p.on('pageerror',e=>{violations++;console.error(style,width,'page',e.message)})
        await p.addInitScript(([style,width])=>{
          localStorage.setItem('kwiz-ui-style',style)
          if([320,430,768].includes(width))localStorage.setItem('kwiz-font','extra')
        },[style,width])
        await p.goto(file)
        const axeHere=audit&&[320,390,1280].includes(width)
        if(axeHere)await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
        if(width===390||width===844){
          await p.evaluate(()=>{window.webkit={messageHandlers:{appearance:{postMessage(){}}}}}); await p.addScriptTag({path:path.resolve(__dirname,'../ios/bridge.js')})
          await p.evaluate(w=>kwizInsets(w===390?[59,0,34,0]:[0,59,21,59]),width)
        }
        async function check(name){
          checks++
          const bad=await p.evaluate(()=>{
            const nodes=[document.documentElement,...document.querySelectorAll('dialog[open],.study-head,.actions,.hero,.filters,.sheet-controls,.home-intro,.answer-sheet')]
            return nodes.filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.tagName,n.className,n.scrollWidth-n.clientWidth])
          })
          if(bad.length){violations++;console.log(style,width,name,'overflow',JSON.stringify(bad))}
          if(axeHere){
            audits++
            const results=await p.evaluate(async()=>{
              const {violations}=await axe.run(document)
              return violations.map(r=>[r.id,r.nodes.length,r.nodes[0].target.join(''),r.nodes[0].failureSummary.split('\n')[1]?.slice(0,170)])
            })
            if(results.length){violations++;console.log(style,width,name,JSON.stringify(results))}
          }
        }
        await check('首页')
        for(const [name,open] of [['计划','planSettings'],['自选','customPractice'],['偏好','practiceSettings'],['外观','appearance']]){
          await p.evaluate(f=>window[f](),open);await check(name);await p.evaluate(()=>modal.close())
        }
        for(const name of ['题库','复习','知识库','统计','备份','导入']){
          await p.evaluate(n=>go(n),name);await check(name)
          if(name==='题库'&&await p.locator('#toggleFilters').isVisible()){
            await p.locator('#toggleFilters').click()
            await check('筛选')
          }
        }
        await p.evaluate(()=>{go('首页');start(ids())});await check('答题')
        await p.evaluate(()=>setCrossing(true));await check('排除')
        await p.evaluate(()=>{setCrossing(false);choose('A')});await check('反馈')
        await p.evaluate(()=>showSheet());await check('答题卡')
        await p.evaluate(()=>{modal.close();exitStudy();go('首页');openSettings()})
        if(style==='elegant')await check('设置')
        await p.evaluate(()=>{go('首页');db.run=null;start(ids(),false,10,null,{exam:true,minutes:30})})
        await check('考试')
        await p.close()
      }
    }
    console.log('布局检查',checks,'axe',audits,'异常',violations)
    if(violations)process.exitCode=1
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
