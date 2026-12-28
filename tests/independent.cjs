// Integration checks against an empty LOCAL Wrangler store. No deployed credentials or user records.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const origin='https://localhost:8799'
const pair=async (a,b,body)=>Promise.all([a,b].map(body))
async function main(){
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 try{
  async function open(size,register=false,user='pair8'){
    const p=await browser.newPage({ignoreHTTPSErrors:true,viewport:size,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
    p.setDefaultTimeout(12000)
    p.setDefaultNavigationTimeout(25000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(origin)
    assert.equal(await p.evaluate(()=>Q.length),10)
    await p.getByText(register?'注册':'登录',{exact:true}).first().click()
    const fields={name:user,password:'pair-test-1'}
    if(register)fields.invite=user==='pair8'?'testpair8':'thirdxx7'
    for(const [key,value] of Object.entries(fields))await p.locator('#accountForm [name='+key+']').fill(value)
    await p.locator('#accountForm .primary').click()
    await p.waitForFunction(()=>window.cloudMessage==='已同步')
    assert.deepEqual(await p.evaluate(()=>[kwizUser,Q.length,!!collectTopics().values().next().value.card.steps]),[user,1776,false])
    return p
  }
  const phone={width:390,height:844}, desktop={width:1280,height:900}
  const a=await open(phone,true), b=await open(desktop)
  const offline=(p,on)=>p.context().setOffline(on)
  const sync=async p=>{
    await p.evaluate(()=>window.cloudSync())
    await p.waitForFunction(()=>window.cloudMessage==='已同步')
  }
  const converge=async()=>{
    for(let i=0;i<2;i++){await sync(a);await sync(b)}
    for(const p of [a,b])assert.equal(await p.evaluate(()=>validData(db)),true)
  }
  // Independent local reports share the same history number. Both must survive.
  await pair(a,b,p=>offline(p,true))
  await pair(a,b,(p,i)=>p.evaluate(i=>{
    start([i])
    const q=Q[i]
    db.run.pick=db.run.picks[0]=[...displayOptions(db.run,0)].find(c=>c!==q.answer)
    submitPick()
    completeRun()
    leaveResult()
    Q[15].memo='笔记'+i
    Q[15].tags=['设备'+i]
    db.cards=[{bank:'测试',topic:'知识点'+i,note:'备注',steps:'',traps:'',source:''}]
    save()
  },i))
  await pair(a,b,p=>offline(p,false))
  await converge()
  for(const p of [a,b]){
    const check=await p.evaluate(()=>[db.history.length,db.reports.length,db.attempts.length,
      new Set(db.reports.map(r=>r.no)).size,db.reports.every(r=>db.attempts[r.attemptIds[0]].id===r.items[0]),
      !!(Q[0].book&&Q[1].book),Q[15].memo.includes('笔记0')&&Q[15].memo.includes('笔记1'),
      Q[15].tags.length,db.cards.length,db.suspended?.length||0])
    assert.deepEqual(check,[2,2,2,2,true,true,true,2,2,0])
  }
  console.log('✓ 独立交卷、记录编号、错题、知识卡、笔记和标签并发合并')
  await a.evaluate(()=>{db.goal=25;db.batchSize=5;start([0,1,2]);exitStudy()})
  await converge()
  assert.deepEqual(await b.evaluate(()=>[dailyGoal(),batchSize(),db.run.items]),[25,5,[0,1,2]])
  await pair(a,b,p=>offline(p,true))
  await pair(a,b,(p,i)=>p.evaluate(i=>{
    go('练习')
    jump(i)
    const r=db.run
    r.picks[i]=r.pick=Q[i].answer
    submitPick()
    toggleFlag()
    exitStudy()
  },i))
  await pair(a,b,p=>offline(p,false))
  await converge()
  for(const p of [a,b]){
    const check=await p.evaluate(()=>[db.attempts.length,db.run.scores.filter(Boolean).length,
      db.run.flags.filter(Boolean).length,db.run.attemptIds.every((v,k)=>db.attempts[v].id===db.run.items[k])])
    assert.deepEqual(check,[4,2,2,true])
  }
  console.log('✓ 登录后目标同步、同一组分头答题、存疑和作答关联')
  await b.evaluate(()=>{go('练习');jump(2)})
  await a.evaluate(()=>{Q[8].star=true;save()})
  await sync(a)
  await b.evaluate(()=>cloudSync())
  assert.deepEqual(await b.evaluate(()=>[page,db.run.pos,!!Q[8].star,!$('syncHint').hidden]),['练习',2,false,true])
  await b.evaluate(()=>{Q[9].star=true;save();exitStudy()})
  await converge()
  for(const p of [a,b])assert(await p.evaluate(()=>Q[8].star&&Q[9].star&&validData(db)))
  console.log('✓ 答题时不打断，返回首页合并两端新标记')
  await pair(a,b,p=>offline(p,true))
  await pair(a,b,(p,i)=>p.evaluate(i=>{
    const item={bank:'本地',topic:'隔离',title:'设备'+i,options:['甲','乙'],answer:'A'}
    const id=Q.push(item)-1
    db.saved??=[]
    db.saved.push({name:'设备'+i,kind:'paper',items:[id]})
    start([id])
    choose('B')
    completeRun()
    leaveResult()
  },i))
  await pair(a,b,p=>offline(p,false))
  await converge()
  await b.reload()
  await b.waitForFunction(()=>window.cloudMessage==='已同步')
  for(const p of [a,b])assert.deepEqual(await p.evaluate(()=>[
    db.saved.length,db.saved.every(s=>Q[s.items[0]].title===s.name),
    db.reports.every(r=>db.attempts[r.attemptIds[0]].id===r.items[0]),db.attempts.length,db.history.length,
    Q.length,validData(db)
  ]),[2,true,true,6,4,1778,true])
  console.log('✓ 两端新增同下标题目，固定卷和报告在重载后均指向正确题目')
  const third=await open(phone,true,'third7')
  assert.deepEqual(await third.evaluate(()=>[db.attempts?.length||0,Q.length,dailyGoal()]),[0,1776,10])
  await b.context().clearCookies()
  await b.evaluate(()=>cloudSync())
  await b.waitForFunction(()=>window.cloudExpired===true)
  assert.equal(await b.evaluate(()=>db.history.length),4)
  console.log('✓ 账号隔离、会话失效时保留本机进度')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
