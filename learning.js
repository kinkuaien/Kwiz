// Calendar days are local to the studying device, independent of UTC and DST offsets.
function localDay(time=Date.now()) {
  const d=new Date(time)
  return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()
}
function shiftDay(time,count) {
  const d=new Date(time)
  return new Date(d.getFullYear(),d.getMonth(),d.getDate()+count).getTime()
}
const dailyGoal=()=>db.goal||10
const batchSize=()=>db.batchSize||10
function studyDays(length=7) {
  const today=localDay()
  const days=Array.from({length},(_,i)=>({
    date:new Date(shiftDay(today,i+1-length)),total:0,auto:0,right:0,ids:new Set(),duration:0
  }))
  const index=new Map(days.map(d=>[+d.date,d])), visited=new Set()
  for(const a of db.attempts||[]){
    const time=localDay(a.time)
    visited.add(time)
    const d=index.get(time)
    if(!d)continue
    d.total++
    d.ids.add(a.id)
    d.duration+=a.duration||0
    if(!isWritten(Q[a.id])){d.auto++;d.right+=Number(a.ok)}
  }
  let streak=0
  for(let date=visited.has(today)?today:shiftDay(today,-1);visited.has(date);date=shiftDay(date,-1))streak++
  return {days,today:days.at(-1),streak}
}
function planSettings(){
  openModal('学习计划',`<form id="planForm" class="study-form">
    <label>每日目标（题）<input name="goal" type="number" inputmode="numeric" min="1" max="500" required value="${dailyGoal()}"></label>
    <div class="presets">${[5,10,20,50].map(n=>`<button type="button" onclick="this.form.elements.goal.value=${n}">${n} 题</button>`).join('')}</div>
    <p>每天按本地日期统计，判分后计入。当天重练同一道题只算一次。</p>
    <label>每组最多练几题<input name="size" type="number" inputmode="numeric" min="1" max="100" required value="${batchSize()}"></label>
    <p>首页优先续练，其次复习到期题，再练新题。自选组卷可单独调整题数。</p>
    <button class="primary full">保存计划</button></form>`)
  $('planForm').onsubmit=e=>{
    e.preventDefault()
    const f=e.currentTarget.elements
    db.goal=Number(f.goal.value)
    db.batchSize=Number(f.size.value)
    const ok=save()
    modal.close()
    render()
    notify(ok?'学习计划已保存':'计划已调整，请导出备份')
  }
}
const offlineBuild='kwiz.example.invalid'.endsWith('.invalid') && ['ios','android'].includes(kwizHost)
function accountBar(){
  if(offlineBuild)return ''
  if(guest)return `<div class="accountBar"><span>${icon('hard-drive',16)}游客 · 本机保存</span>
    <button class="link" onclick="account('register')">注册</button>
    <button class="login-cta" onclick="account()">登录</button></div>`
  if(cloudEnabled)return `<div class="accountBar">${member?`<button class="link device-access" onclick="showLoginDevices()" aria-label="账号与设备，${esc(kwizUser)}">${icon('shield-check',17)}<b>${esc(kwizUser)}</b>${icon('chevron-down',14)}</button>`:`<span>${icon('cloud-upload',17)}私人云</span>`}
    ${syncButton()}${member?'<button class="link" onclick="signOut()">退出登录</button>':''}</div>`
  if(kwizHost==='ios'||kwizHost==='android')return `<div class="accountBar"><span>本地独立版</span>
    <button class="link" onclick="switchDeviceLibrary()">返回云题库</button></div>`
  return ''
}
function syncButton(){
  return `<button class="link sync-button" onclick="if(window.cloudExpired&&member)account();else window.cloudSync?.()" title="检查并同步"><span data-cloud>${esc(window.cloudMessage||'正在同步…')}</span>${icon('refresh-cw',14)}</button>`
}
function cloudPanel(){
  if(offlineBuild)return '<section class="panel"><h2>本地版</h2><p>题库与进度仅保存在本机，请定期导出备份。</p></section>'
  const local=(window.webkit?.messageHandlers?.studyCloud||androidApp)?`
    <p class="muted">本地版可离线使用，与游客和账号进度分开保存。</p>
    <button onclick="openDeviceLibrary()">打开本地版</button>`:''
  if(kwizHost==='ios'||kwizHost==='android')return `<section class="panel"><h2>本地独立版</h2>
    <p>这里的内容只保存在这台设备上。联网后可回到云题库登录。</p>${accountBar()}</section>`
  if(!cloudEnabled)return guest?`<section class="panel"><h2>游客模式</h2><p>游客题库只保存在这台设备上。登录后可在手机和网页上同步账号资料。</p>
    <button class="primary" onclick="account()">登录</button> <button onclick="account('register')">注册</button>${local}</section>`:''
  return `<section class="panel"><h2>${icon('cloud-upload')}私人云自动同步</h2>
    <p>题库、进度、错题和学习计划会自动同步。答题或编辑时保留当前页面，回到首页接收另一台设备的更新。</p>
    ${accountBar()}
    ${local}</section>`
}
function switchDeviceLibrary(){
  if(window.kwizAndroid?.switchLibrary)window.kwizAndroid.switchLibrary()
  else if(window.webkit?.messageHandlers?.studyCloud)window.webkit.messageHandlers.studyCloud.postMessage(1)
  else notify('正在连接 App，请稍后重试')
}
function openDeviceLibrary(){
  const open=switchDeviceLibrary
  if(unsaved||stale||writingPictures||window.hasCloudChanges?.()){
    ask('仍有未保存或未同步的内容','建议先确认同步状态并导出备份，再切换到本地版。','仍要切换',open,true)
  }else open()
}
function nextBatch(today){
  const remaining=dailyGoal()-today.ids.size
  return remaining>0?Math.min(remaining,batchSize()):batchSize()
}
function dueOrder(a,b) {
  return (Q[a].due||0)-(Q[b].due||0) || Number(!!Q[b].book)-Number(!!Q[a].book) || a-b
}
function suggestedStudy(live,today) {
  const r=db.run, fresh=live.filter(q=>q.ok==null).length, review=live.filter(due).length
  const limit=nextBatch(today)
  if(r){
    const done=r.pos===r.items.length
    return {title:done?'本组练习已完成':'继续'+runType(r),
      detail:runBank(r)+' · '+(done?'共 '+r.items.length+' 题':'第 '+(r.pos+1)+' / '+r.items.length+' 题'),
      cta:done?'查看结果':'继续练习',action:"go('练习')"}
  }
  if(!live.length)return {title:'添加第一份题库',detail:'支持表格、文本或手动录题',cta:'导入题库',action:"go('导入')"}
  if(review)return {title:'到期复习',detail:`共 ${review} 题待复习 · 本组 ${Math.min(review,limit)} 题`,
    cta:'开始复习',action:`start(ids().filter(i=>due(Q[i])).sort(dueOrder),false,${limit})`}
  const goalMet=today.ids.size>=dailyGoal()
  if(fresh)return {title:goalMet?'今日目标已达成':'今日练习',detail:`已做 ${live.length-fresh} / ${live.length} 题 · 还剩 ${fresh} 道新题`,
    cta:`练习 ${Math.min(limit,fresh)} 道新题`,action:`start(ids().filter(i=>Q[i].ok==null),true,${limit})`}
  const mistakes=live.filter(q=>q.book).length
  if(mistakes)return {title:'回顾错题',detail:`共 ${mistakes} 道错题 · 本组 ${Math.min(limit,mistakes)} 题`,
    cta:'重练错题',action:`start(ids().filter(i=>Q[i].book),true,${limit})`}
  return {title:'已做完全部新题',detail:'暂无到期题，随机抽题巩固记忆',cta:`随机练习 ${Math.min(limit,live.length)} 题`,action:`start(ids(),true,${limit})`}
}
const practiceSources=['智能组卷','到期复习','未做','错题本','易错','收藏','全部状态']
function customPractice(initialBank='',initialState='智能组卷',initialTopic='',initialSection=''){
  if(!ids().length)return go('导入')
  openModal('自选练习',`<form id="practiceForm" class="study-form">
    <div class="form-pair">
      <label>题库<select name="library"><option value="">全部题库</option>${set(banks(),initialBank)}</select></label>
      <label>知识点<select name="topic"></select></label>
    </div>
    <label hidden>题册分组<select name="section"></select></label>
    <div class="form-pair">
      <label>范围<select name="source">${set(practiceSources,initialState)}</select></label>
      <label>题型<select name="type"><option value="">全部题型</option>${set(['单选题','多选题','判断题',...writtenTypes],'')}</select></label>
    </div>
    <div class="form-pair">
      <label>题数<input name="amount" type="number" inputmode="numeric" min="1" max="10000" required value="${batchSize()}"></label>
      <label>抽题顺序<select name="sequence">${set(['随机','顺序'],'随机')}</select></label>
    </div>
    <div class="presets">${[5,10,20,50].map(n=>`<button type="button" onclick="this.form.elements.amount.value=${n};this.form.oninput()">${n} 题</button>`).join('')}</div>
    <div class="row form-modes">
      <label class="row"><input name="shuffle" type="checkbox">选项乱序</label>
      <label class="row"><input name="exam" type="checkbox">模拟考试</label>
    </div>
    <label hidden>考试时长<select name="minutes"><option value="0">不限时</option>${[5,10,15,30,45,60,90,120,150,180].map(n=>`<option value="${n}">${n} 分钟</option>`).join('')}</select></label>
    <p id="practiceHint" role="status"></p>
    <button class="primary full" id="customStart"></button>
  </form>`,'practice-setup')
  const form=$('practiceForm'), input=form.elements
  function fill(topic=''){
    const list=new Set(Q.filter(q=>active(q)&&(!input.library.value||input.library.value===q.bank)).map(q=>q.topic))
    input.topic.innerHTML='<option value="">全部知识点</option>'+set([...list],topic)
  }
  function sections(chosen=''){
    const groups=new Set()
    for(const q of Q){
      if(!active(q)||input.library.value&&q.bank!==input.library.value||input.topic.value&&q.topic!==input.topic.value)continue
      const key=printedSection(q)
      if(key)groups.add(key)
    }
    input.section.innerHTML='<option value="">全部题组</option>'+set([...groups],chosen)
    input.section.parentElement.hidden=!groups.size
  }
  function pool(){
    const matched=matchingIds({bank:input.library.value,topic:input.topic.value,type:input.type.value,
      state:input.source.value==='智能组卷'?'全部状态':input.source.value},false)
    const group=input.section.value
    return group?matched.filter(i=>printedSection(Q[i])===group):matched
  }
  function update(e){
    if(e?.target===input.library)fill()
    if(e?.target===input.topic||e?.target===input.library)sections(input.section.value)
    const smart=input.source.value==='智能组卷', review=input.source.value==='到期复习'
    const n=pool().length, amount=Math.min(n,Math.floor(Number(input.amount.value)))
    input.minutes.parentElement.hidden=!input.exam.checked
    input.sequence.disabled=smart||review
    input.sequence.options[0].textContent=smart?'优先复习':review?'最早到期':'随机'
    if(smart||review)input.sequence.selectedIndex=0
    const info=smart?'依次抽取到期题、新题、错题和其他题。':review?'先练最早到期的题。':''
    const tip=input.exam.checked?'交卷前可改选，提交后显示答案。':''
    $('practiceHint').textContent=n?`匹配 ${n} 题。${info}${tip}`:'当前没有匹配的题目，请更换范围或题型。'
    $('customStart').disabled=amount<=0||!input.amount.validity.valid
    $('customStart').textContent=n?`开始${input.exam.checked?'考试':'练习'} · ${Math.max(0,amount)} 题`:'暂无可练题目'
  }
  fill(initialTopic)
  sections(initialSection)
  // On WebKit, rewriting the label between pointerdown and click cancels the tap.
  // Number edits already update on input. Selects and switches update on change.
  form.oninput=e=>{if(!e||e.target===input.amount)update(e)}
  form.onchange=e=>{if(e.target!==input.amount)update(e)}
  form.onsubmit=e=>{
    e.preventDefault()
    let list=pool()
    if(!list.length)return update()
    const source=input.source.value
    if(source==='智能组卷'){
      const rank=i=>due(Q[i])?0:Q[i].ok==null?1:Q[i].book?2:3
      list=shuffled(list).sort((a,b)=>rank(a)-rank(b)||(!rank(a)?dueOrder(a,b):0))
    }else if(source==='到期复习')list.sort(dueOrder)
    else if(input.sequence.value==='随机')list=shuffled(list)
    start(list,false,Number(input.amount.value),null,{exam:input.exam.checked,minutes:Number(input.minutes.value),shuffle:input.shuffle.checked})
  }
  update()
}

function normalizedSearch(text){
  return String(text??'').normalize('NFKC').toLowerCase().replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/[\t\n\r ]+/g,' ').trim()
}
const searchTerms=text=>normalizedSearch(text).split(' ').filter(Boolean)
const consolidated=q=>!!(q.book&&q.ok&&Number(q.stage)>=2)
function reviewPlan(){
  const today=localDay()
  const list=ids().filter(i=>due(Q[i])||Q[i].due!=null)
  const future=new Map(), current=[]
  for(const id of list){
    const q=Q[id]
    if(due(q)){current.push(id);continue}
    const date=localDay(q.due)
    if(!future.has(date))future.set(date,[])
    future.get(date).push(id)
  }
  const upcoming=[...future].sort((a,b)=>a[0]-b[0])
  return {today,current:current.sort(dueOrder),upcoming}
}
function reviewAgenda(){
  const {current,upcoming}=reviewPlan()
  const next=upcoming[0]
  const future=next?`${dateLabel(next[0])} 有 ${next[1].length} 题到期`:'提交答案后自动安排复习'
  return `<section class="review-agenda">
    <button onclick="showSchedule()" aria-haspopup="dialog">
      ${icon('calendar-days',20)}
      <span class="grow"><b>${current.length?'今天待复习 '+current.length+' 题':'今天没有到期题'}</b><small>${future}</small></span>
      <span class="schedule-link">复习日历 ${icon('chevron-right',15)}</span>
    </button>
    <div id="reviewAction"></div>
  </section>`
}
function showSchedule(){
  const {today,current,upcoming}=reviewPlan()
  const items=[[today,current],...upcoming]
  openModal('复习日历',`<p class="muted">答错后次日复习。连续答对后依次间隔 3、7、14、30 天。错题本里的题目由你决定何时移出。</p>
    <div class="review-days">${items.map(([day,rows],i)=>`<div class="row line">
      <div class="grow"><b>${i===0?'今天':dateLabel(day)}</b> <small>星期${'日一二三四五六'[new Date(day).getDay()]}</small>
      <small>${rows.length} 题${rows.some(id=>Q[id].book)?' · 错题 '+rows.filter(id=>Q[id].book).length+' 道':''}</small></div>
      ${rows.length?`<button class="soft" data-due-group="${i}">${i?'查看安排':'开始复习'}</button>`:''}</div>`).join('')}</div>
    ${items.length===1&&!current.length?'<p>还没有复习安排，可以先从首页做一组新题。</p>':''}`)
  for(const button of modal.querySelectorAll('[data-due-group]')){
    const index=Number(button.dataset.dueGroup)
    const [day,list]=items[index]
    button.onclick=()=>{
      if(!index)return start(list,false,batchSize())
      openModal(dateLabel(day)+' 的复习',`<p>预计 ${list.length} 题。提前练习后会重新安排日期。</p>
        <div class="review-days">${list.slice(0,40).map(id=>`<div class="line">
          <small>${esc(Q[id].bank)} · ${esc(Q[id].topic)}</small>
          <div class="q-title">${rich(Q[id].title)}</div></div>`).join('')}
        ${list.length>40?'<p>另有 '+(list.length-40)+' 题</p>':''}</div>
        <div class="row end dialog-actions"><button onclick="showSchedule()">返回日历</button>
          <button class="primary" id="earlyReview">提前练习 · ${Math.min(batchSize(),list.length)} 题</button></div>`)
      $('earlyReview').onclick=()=>start(list,false,batchSize())
    }
  }
}
function reviewAction(){
  if(!$('reviewAction'))return
  const count=Math.min(batchSize(),filteredIds.length)
  const candidates=filteredIds.filter(i=>consolidated(Q[i]))
  const note=filter==='错题本'?'答错自动收录，连续答对两次可手动移出。':
    filter==='反复答错'?'累计答错两次及以上。':filter==='可移出错题本'?'移出后仍保留复习计划和作答历史。':''
  const promote=filter==='错题本'&&candidates.length
  $('reviewAction').innerHTML=`${note?`<p>${note}</p>`:''}
    <div class="row">${promote?`<button class="link" onclick="applyFilter('可移出错题本')">可移出 ${candidates.length} 题</button>`:''}
    ${count?`<button class="primary push" onclick="startReview()">${icon('play',15)}${examMode?'开始考试':filter==='错题本'?'错题重练':'开始练习'} · ${count} 题</button>`:''}</div>`
}
function startReview(){
  const list=[...filteredIds]
  if(filter==='到期复习')list.sort(dueOrder)
  else if(filter==='错题本'||filter==='反复答错')list.sort((a,b)=>Number(consolidated(Q[a]))-Number(consolidated(Q[b]))||
    Number(due(Q[b]))-Number(due(Q[a]))||Number(Q[b].errors||0)-Number(Q[a].errors||0))
  start(list,false,batchSize(),null,{exam:examMode,minutes:examMinutes,shuffle:shuffleMode})
}
function applyFilter(state){
  filter=filter===state?'全部状态':state
  if($('stateFilter'))$('stateFilter').value=filter
  renderQuestions()
}
function bankShortcuts(){
  const options=page==='复习'?['反复答错','可移出错题本','收藏','有笔记']:['未做','错题本','收藏','有笔记']
  return `<div class="library-quick" role="group" aria-label="常用筛选">
    ${options.map(state=>`<button data-state="${state}" onclick="applyFilter('${state}')" aria-pressed="${filter===state}">${state}</button>`).join('')}
    <label><span class="sr-only">题目排序</span><select id="sortQuestions" onchange="questionSort=this.value;renderQuestions(0)">
    ${set(['默认排序','最近练习','错得最多','最早到期','最近添加'],questionSort)}</select></label>
  </div>`
}
function orderQuestions(list){
  if(questionSort==='最近添加')return list.reverse()
  if(questionSort==='最近练习'){
    const latest=new Map()
    for(const row of db.attempts||[])latest.set(row.id,Math.max(latest.get(row.id)||0,row.time))
    return list.sort((a,b)=>(latest.get(b)||0)-(latest.get(a)||0))
  }
  if(questionSort==='错得最多')return list.sort((a,b)=>Number(Q[b].errors||0)-Number(Q[a].errors||0))
  if(questionSort==='最早到期')return list.sort((a,b)=>(Q[a].due??(due(Q[a])?0:Infinity))-(Q[b].due??(due(Q[b])?0:Infinity)))
  return list
}
function toggleListStar(id){
  const q=Q[id]
  q.star=!q.star
  if(!save()){notify('未能保存，请导出备份');return}
  const y=scrollY
  renderQuestions(listIndex)
  scrollTo(0,y)
  $('star-'+id)?.focus({preventScroll:true})
  notify(q.star?'已收藏':'已取消收藏')
}
