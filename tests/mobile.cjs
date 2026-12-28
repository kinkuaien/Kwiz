// Mobile emulation checks actual taps, rotation and reload. Never reuse a personal profile.
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,webkit}=require('playwright')
const root=join(__dirname,'..')
const url=pathToFileURL(process.env.KWIZ_PAGE||join(root,'index.html')).href
const engine=process.argv[2]||'chrome'

async function main() {
  const browser=engine==='webkit'?await webkit.launch():await chromium.launch({channel:'chrome'})
  try {
    const portrait={width:390,height:844},landscape={width:844,height:390}
    const ctx=await browser.newContext({locale:'zh-CN',timezoneId:'Asia/Shanghai',
      viewport:portrait,isMobile:true,hasTouch:true,deviceScaleFactor:2})
    const page=await ctx.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{ if (/^https?:/.test(req.url())) errors.push(req.url()) })
    page.setDefaultTimeout(4500)
    page.setDefaultNavigationTimeout(25000)
    const el=selector=>page.locator(selector)
    const tap=label=>page.getByRole('button',{name:label,exact:true}).first().tap()
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('kwiz1')))
    const fit=async label=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' 横向溢出')
    }
    await page.goto(url)
    await tap('题库')
    assert.equal(await el('#bankFilter').isVisible(),false)
    await tap('筛选')
    for (const layout of [portrait,landscape,{width:768,height:1024}]) {
      await page.setViewportSize(layout)
      await fit('筛选区')
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.filters select')].every(s=>s.getBoundingClientRect().height>=40)),
        '筛选框可点击高度不足 40 像素')
    }
    await page.setViewportSize(portrait)
    await tap('首页')
    await tap('练习 10 道新题')
    for (let i=0;i<10;i++) {
      if (i===3) {
        await tap('答题卡')
        await el('#modal .numbers button').nth(5).tap()
        assert.equal((await read()).run.pos,5)
        await tap('答题卡')
        await el('#modal .numbers button').nth(3).tap()
        await page.reload()
        await el('.question-box').waitFor()
        assert.equal((await read()).run.pos,3)
      }
      if (i===5) await page.setViewportSize(landscape)
      if (i===6) await page.setViewportSize(portrait)
      const state=await read(), question=state.questions[state.run.items[i]]
      assert.equal(state.run.pos,i)
      for (const c of question.answer) await el('.option[data-letter="'+c+'"]').tap()
      if (question.answer.length>1) await tap('确认答案')
      await el('.verdict.good').waitFor()
      await fit('第 '+(i+1)+' 题')
      if (i===1) {
        await el('.concept').tap()
        await el('.knowledge-card').waitFor()
        await tap('关闭')
      }
      if (i===6) {
        await tap('保存退出')
        await tap('继续练习')
        await el('.verdict.good').waitFor()
      }
      if (i!==5) {
        const bar=await el('.actions').boundingBox()
        assert.ok(bar.y+bar.height<=portrait.height+1 && bar.y>=0,'底部操作区不可见')
      }
      await tap(i===9?'查看结果':'下一题')
    }
    await fit('结果')
    assert.match(await el('.score').innerText(),/100%/)
    assert.equal((await read()).attempts.length,10)
    await tap('返回首页')
    await fit('首页')
    assert.deepEqual(errors,[])
    console.log('✓',engine,'10 题连续触屏、切题、刷新、横竖屏切换、知识卡和续练')
  } finally { await browser.close() }
}
main().catch(e=>{ console.error(e);process.exitCode=1 })
