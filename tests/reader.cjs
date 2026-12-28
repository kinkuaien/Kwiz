// Local-only validation. Uses a synthetic owner in scripts/local-cloud.cjs.
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const origin='https://localhost:8799'
const pages=path.resolve(__dirname,'../dist/Bio/pages')
const full=process.argv.includes('--all')
async function main(){
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 try{
  const p=await browser.newPage({ignoreHTTPSErrors:true,viewport:{width:390,height:844},locale:'zh-CN',hasTouch:true,isMobile:true})
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  p.setDefaultTimeout(9500)
  const snap=async name=>{
    if(process.env.QAT)await p.screenshot({path:path.join(process.env.QAT,'reader-'+name+'.png')})
  }
  await p.goto(origin)
  const guest=await p.evaluate(async()=>[(await fetch('/reference/0/5')).status,(await fetch('/0-5.jpg')).status,!!window.kwizReader])
  assert.deepEqual(guest,[401,404,false])
  assert.deepEqual(await p.evaluate(async()=>[typeof window.kwizProof,(await fetch('/proof')).status]),['undefined',401])
  await snap('guest')
  await p.getByText('登录',{exact:true}).click()
  await p.locator('#accountForm [name=name]').fill('demo_owner')
  await p.locator('#accountForm [name=password]').fill('temporary-for-local-test')
  await p.locator('#accountForm .primary').click()
  await p.locator('#accountForm [name=next]').fill('readerTest12')
  await p.locator('#accountForm .primary').click()
  await p.waitForFunction(()=>window.cloudMessage==='已同步')
  await snap('owner')
  assert.deepEqual(await p.evaluate(()=>[new Set(Q.map(printedSection)).size,Q.filter(q=>!!printedSection(q)).length]),[9,1776])
  assert.deepEqual(await p.evaluate(()=>[!!window.kwizReader,kwizUser,Q.length,Q.filter((_,i)=>!!kwizReader.links(i)).length]),[true,'demo_owner',1776,1776])
  assert.deepEqual(await p.evaluate(async()=>[(await fetch('/0-5.jpg')).status,(await fetch('/reference/0/5')).status,
    (await fetch('/reference/0/290',{headers:{'X-Account':kwizUser}})).status]),[404,403,404])
  console.log('✓ 游客拒绝、首次改密、原始路径不直出、目录页码有效')
  await p.evaluate(()=>{start([0,1]);choose('A')})
  await p.locator('#feedback .reader-links button').nth(1).click()
  const img=p.locator('#readerImage')
  await img.waitFor()
  assert.equal(await img.getAttribute('alt'),'原题册 第 4 页')
  await snap('page')
  await p.locator('#readerNext').click()
  await p.waitForFunction(()=>$('readerImage').alt.includes('5 页')&&!$('readerImage').hidden)
  await p.locator('#readerOrigin').click()
  await p.locator('#readerBooks button').nth(2).click()
  await img.waitFor()
  assert.equal(await img.getAttribute('alt'),'通关解析 第 6 页')
  await p.locator('#readerZoom').click()
  assert(await p.evaluate(()=>$('readerPaper').scrollWidth>$('readerPaper').clientWidth))
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(()=>db.run.pos),0)
  await p.evaluate(()=>{exitStudy();go('知识库')})
  await p.getByText('查阅原书').click()
  await img.waitFor()
  await p.locator('#readerChapter').selectOption('3')
  await p.setViewportSize({width:844,height:390})
  await img.waitFor()
  assert.equal(await img.getAttribute('alt'),'高分笔记 第 30 页')
  await snap('landscape')
  await p.locator('#readerClose').click()
  await p.waitForFunction(()=>db.reading?.positions[0]===30)
  await p.evaluate(()=>cloudSync())
  await p.reload()
  await p.waitForFunction(()=>window.cloudMessage==='已同步')
  await p.evaluate(()=>{go('知识库');kwizReader.open()})
  await img.waitFor()
  assert.equal(await img.getAttribute('alt'),'高分笔记 第 30 页')
  await p.locator('#readerClose').click()
  console.log('✓ 直达题册与解析、切换章节、放大、横屏和阅读位置恢复')
  const sizes=[289,175,340]
  const list=sizes.flatMap((n,i)=>(full?Array.from({length:n},(_,j)=>j+1):[1,Math.floor(n/2),n]).map(j=>[i,j]))
  const digests=await p.evaluate(async pairs=>{
    const results=[]
    async function run(){
      while(pairs.length){
        const [i,j]=pairs.pop()
        const res=await fetch('/reference/'+i+'/'+j,{headers:{'X-Account':kwizUser}})
        if(res.status!==200||!res.headers.get('Cache-Control')?.includes('no-store'))throw Error('Missing private page '+i+' / '+j)
        const data=await crypto.subtle.digest('SHA-256',await res.arrayBuffer())
        results.push([i,j,Array.from(new Uint8Array(data),v=>v.toString(16).padStart(2,'0')).join('')])
      }
    }
    await Promise.all(Array.from({length:4},run))
    return results
  },list)
  for(const [i,j,hash] of digests)assert.equal(hash,createHash('sha256').update(fs.readFileSync(path.join(pages,i+'-'+j+'.jpg'))).digest('hex'))
  assert.equal(digests.length,list.length)
  console.log('✓ '+list.length+' 页内容与本机逐字节摘要一致，响应禁止缓存')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
