// Check the fallback navigation and action bar on both web engines, with artificial study data.
const assert=require('node:assert/strict')
const path=require('node:path'),{pathToFileURL}=require('node:url')
const {chromium,webkit}=require('playwright')
const root=path.resolve(__dirname,'..')
const file=pathToFileURL(process.env.KWIZ_PAGE||path.join(root,'index.html')).href
async function run(engine){
  const browser=await(engine===webkit?engine.launch():engine.launch({channel:'chrome'}))
  const errors=[]
  try{
    for(const [width,height,bottom,style,scheme] of [[390,844,0,'classic','light'],[402,874,34,'classic','dark'],[375,812,34,'elegant','dark'],[320,568,0,'elegant','light'],[430,932,34,'classic','light']]){
      const p=await browser.newPage({viewport:{width,height},locale:'zh-CN',colorScheme:scheme,isMobile:true,hasTouch:true})
      p.on('pageerror',e=>errors.push(e.message))
      p.setDefaultTimeout(12000)
      await p.addInitScript(style=>localStorage.setItem('kwiz-ui-style',style),style)
      await p.goto(file)
      if(bottom)await p.evaluate(n=>document.documentElement.style.setProperty('--bottom',n+'px'),bottom)
      const shot=async suffix=>{
        if(process.env.QAT)await p.screenshot({path:path.join(process.env.QAT,'glass-'+engine.name()+'-'+width+'-'+suffix+'.png')})
      }
      const check=async()=>{
        const state=await p.evaluate(()=>{
          const nav=$('tabs'),rect=nav.getBoundingClientRect()
          const buttons=[...nav.children]
          return {
            width:document.documentElement.scrollWidth,
            right:rect.right,left:rect.left,bottom:rect.bottom,
            selected:buttons.filter(btn=>btn.hasAttribute('aria-current')).length,
            count:buttons.length,
            size:buttons.every(b=>b.offsetHeight>=44&&b.offsetWidth>=44&&b.scrollWidth<=b.offsetWidth+1&&b.scrollHeight<=b.offsetHeight+1),
            hit:buttons.every(b=>{
              const r=b.getBoundingClientRect()
              return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b
            })
          }
        })
        assert(state.width<=width+1&&state.left>=8&&state.right<=width-8&&state.bottom<=height-bottom+1,JSON.stringify(state))
        assert(state.count===(style==='elegant'?6:5)&&state.selected===1&&state.size&&state.hit,JSON.stringify(state))
      }
      await check()
      await shot('home')
      const tabs=p.locator('#tabs button')
      await tabs.nth(1).tap()
      await p.waitForFunction(()=>page==='题库')
      await p.waitForTimeout(390)
      await check()
      await shot('library')
      const first=await tabs.nth(1).boundingBox(),last=await tabs.nth(3).boundingBox()
      const y=first.y+first.height/2
      await p.mouse.move(first.x+first.width/2,y)
      await p.mouse.down()
      await p.mouse.move(last.x+last.width/2,y,{steps:7})
      await p.mouse.up()
      assert.equal(await p.evaluate(()=>page),'知识库')
      await check()
      await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight))
      await p.waitForTimeout(150)
      await check()
      await tabs.first().tap()
      await p.waitForFunction(()=>page==='首页')
      await p.evaluate(()=>start([0,2]))
      assert.equal(await p.locator('#tabs').isVisible(),false)
      const action=async label=>{
        const a=await p.locator('.workbench .actions').evaluate(row=>{
          const r=row.getBoundingClientRect()
          return {y:r.y,bottom:r.bottom,overflow:row.scrollWidth>row.clientWidth+1,
            size:[...row.querySelectorAll('button')].every(b=>b.offsetHeight>=44)}
        })
        assert(a.size&&!a.overflow&&a.bottom<=height-bottom+1&&a.y>=0,JSON.stringify([width,style,label,a]))
      }
      await action('single')
      await p.evaluate(()=>choose('A'))
      await action('feedback')
      await shot('answer')
      await p.locator('.actions .primary').tap()
      await p.waitForFunction(()=>db.run.pos===1)
      await action('multiple')
      await shot('multi')
      await p.close()
    }
    assert.deepEqual(errors,[])
    console.log('✓ '+engine.name()+' 5 种手机布局、两种主题、滑动切换、触控范围与答题底栏通过')
  }finally{await browser.close()}
}
;(async()=>{for(const engine of [chromium,webkit])await run(engine)})().catch(e=>{console.error(e);process.exitCode=1})
