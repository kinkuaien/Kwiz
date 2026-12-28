// Optional local axe-core checks. No test code is shipped in the application.
const {chromium}=require('playwright')
const root=require('node:path').join(__dirname,'..')
let checks=0,failures=0
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try {
 for (const [w,h,mode] of [[1366,870,'light'],[390,844,'light'],[320,670,'dark']]){
 const page=await browser.newPage({viewport:{width:w,height:h},locale:'zh-CN',colorScheme:mode})
 page.setDefaultTimeout(3500)
 page.setDefaultNavigationTimeout(25000)
 await page.goto(pathToFileURL(process.env.KWIZ_PAGE||root+'/index.html').href)
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const audit=async label=>{
   await page.waitForTimeout(200)
   const data=await page.evaluate(async()=>{
     const {violations}=await axe.run(document)
     return violations.map(r=>[r.id,r.nodes.length,r.nodes[0].target.join(''),r.nodes[0].failureSummary.split('\n')[1]?.slice(0,170)])
   })
   checks++
   if (data.length) { failures++;console.error(w,label,JSON.stringify(data)) }
 }
 await audit('home')
 for (const name of ['题库','复习','知识库','统计','导入题库']){await click(name);await audit(name)}
 await page.locator('#upload').setInputFiles(root+'/template.md')
 await audit('导入预览')
 await click('题库');await click('新建题目');await audit('编辑')
 await click('首页');await click('备份与恢复');await audit('备份')
 await click('首页');await click('练习遗传学');await audit('练习')
 await page.keyboard.press('1');await audit('错题')
 await page.locator('.concept').click();await audit('知识卡')
 await click('编辑知识笔记');await audit('卡片编辑');await click('取消')
 await click('记录本次错因');await click('审题遗漏');await audit('记录错因')
 await page.locator('.study-more > summary').click();await click('结束练习');await audit('交卷框');await click('查看结果');await audit('成绩')
 await page.locator('summary').first().click();await audit('回顾')
 await click('返回首页')
 await click('统计');await audit('错因重练')
 await click('题库');await page.locator('.questions input').first().check();await audit('勾选题目')
 await click('批量标记');await audit('批量标记')
 await page.locator('#batchTags').fill('标签一，标签二')
 await click('应用到 1 题')
 if(await page.locator('#toggleFilters').isVisible())await click('筛选')
 await click('标签筛选');await audit('组合标签');await click('应用筛选')
 await click('保存练习');await audit('保存练习');await click('关闭')
 await click('导出题目');await audit('导出题目');await click('取消')
 await page.locator('#exam').check()
 await page.locator('#examMinutes').selectOption('10')
 await audit('计时设置')
 await click('导入题库')
 await page.locator('#upload').setInputFiles(root+'/template-written.md')
 await click('确认导入 2 题')
 await click('练习新导入的题');await audit('输入简答')
 await page.locator('#response').fill('测试输入');await click('查看参考答案');await audit('自评')
 await page.close()
 }
 console.log('共',checks,'个界面状态，有违规项的状态数',failures)
 if (failures) process.exitCode=1
 } finally { await browser.close() }
})().catch(e=>{ console.error(e);process.exitCode=1 })
