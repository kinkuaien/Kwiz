let filteredIds=[], selectedIds=new Set(), listIndex=0, count=10
let topicFilter='', typeFilter='', examMode=false, shuffleMode=false, examMinutes=0, returnY=0
let tagFilter=[], requireAllTags=false, questionSort='默认排序', filtersOpen=false
const pageSize=30
const selected=()=>filteredIds.filter(i=>selectedIds.has(i))
function resetManager() {
  filtersOpen=false
  selectedIds.clear()
  listIndex=0
  questionSort='默认排序'
  topicFilter=typeFilter=''
  tagFilter=[]
  requireAllTags=false
  examMode=shuffleMode=false
  examMinutes=0
  if (!filter) filter=page==='复习' ? (Q.some(q=>active(q)&&due(q))?'到期复习':
    Q.some(q=>active(q)&&q.book)?'错题本':Q.some(q=>active(q)&&q.hard)?'易错':'到期复习') : '全部状态'
}
function manager() {
  const archive=page==='归档'
  const allBanks=archive ? [...new Set(Q.filter(q=>q.archived&&!q.retired).map(q=>q.bank))] : banks()
  if (!allBanks.includes(bank)) bank=''
  const tags=libraryTags()
  const states=['全部状态','到期复习','未做','做对','做错','曾错','错题本','易错','错题本或易错','收藏','有笔记','反复答错','可移出错题本',...tags.map(t=>'标签 · '+t)]
  if (!states.includes(filter)) filter='全部状态'
  app.innerHTML=`<div class="row between page-head">
    <h1>${archive?'已归档':page}</h1><div class="row">
      ${archive?backBtn("go('题库')",'返回题库'):`<button onclick="go('归档')">${icon('archive',16)}已归档</button>
        <button class="primary" onclick="editor()">${icon('plus',17)}新建题目</button>`}</div>
    </div>
    ${page==='复习'?shortcuts()+reviewAgenda():''}
    ${archive?'<p class="muted">归档后保留答题记录与标记。恢复题目后，可重新加入练习。</p>':''}
    <section class="panel manager" data-expanded="${filtersOpen}">
      <div class="filters">
        ${searchBox('搜题目、解析、笔记或标签',word,'word=this.value;renderQuestions(0)')}
        <button class="quiet" id="toggleFilters" aria-expanded="${filtersOpen}" onclick="toggleFilters()">${icon('list-filter',17)}${filtersOpen?'收起':'筛选'}</button>
        <select aria-label="题库" id="bankFilter" onchange="bank=this.value;topicFilter='';fillTopics();renderQuestions(0)"><option value="">全部题库</option>${set(allBanks,bank)}</select>
        <select aria-label="知识点" id="topicFilter" onchange="topicFilter=this.value;renderQuestions(0)"></select>
        <select aria-label="题型" id="typeFilter" onchange="typeFilter=this.value;renderQuestions(0)"><option value="">全部题型</option>${set(['单选题','多选题','判断题',...writtenTypes],typeFilter)}</select>
        ${archive?'':`<select id="stateFilter" aria-label="状态" onchange="filter=this.value;renderQuestions(0)">${set(states,filter)}</select>`}
        <button aria-label="清空筛选" title="清空筛选" class="quiet icon-button" onclick="clearFilters()">${icon('rotate-ccw',17)}</button>
      </div>
      <div class="filter-summary" id="filterSummary"></div>
      ${archive?'':`${bankShortcuts()}<div class="row modes">
        <label class="row"><input id="exam" type="checkbox" ${examMode?'checked':''} onchange="examMode=this.checked;showExamSettings();selectionChanged()">模拟考试</label>
        <label class="row"><input id="shuffle" type="checkbox" ${shuffleMode?'checked':''} onchange="shuffleMode=this.checked;filterSummary()">选项乱序</label>
        <small id="modeTip" class="grow"></small>
        ${tags.length||tagFilter.length?`<button class="link filter-tags" onclick="filterTags()">${icon('tags',16)}标签筛选</button>`:''}
        <button class="link export-set" onclick="exportSelection()">${icon('download',16)}导出题目</button>
        <button class="link save-set" onclick="savePractice()">${icon('bookmark',16)}保存练习</button>
      </div>
      ${tagFilter.length?`<div class="row selected-tags"><small>${requireAllTags?'全部满足':'任一满足'}</small>
        ${tagFilter.map((t,k)=>`<button class="soft" aria-label="移除筛选标签${esc(t)}" onclick="tagFilter.splice(${k},1);listIndex=0;manager()">${esc(t)}${icon('x',14)}</button>`).join('')}</div>`:''}`}
      ${savedBlock()}
      ${archive?'':`<div class="exam-time row" id="examSettings" hidden>
        <label for="examMinutes">考试时长</label>
        <select id="examMinutes" onchange="examMinutes=Number(this.value);showExamSettings()">
          ${[0,5,10,15,30,45,60,90,120,150,180].map(v=>`<option value="${v}" ${examMinutes===v?'selected':''}>${v?v+' 分钟':'不限时'}</option>`).join('')}
        </select><small id="examHelp" class="grow"></small></div>`}
      <div id="results"></div>
    </section>`
  fillTopics()
  showExamSettings()
  renderQuestions(listIndex)
}
function showExamSettings() {
  filterSummary()
  if (!$('examSettings')) return
  $('examSettings').hidden=!examMode
  $('examHelp').textContent=examMinutes?'到时自动交卷。切换标签页或刷新仍计时，保存退出可暂停。':'交卷前可改选，简答与计算题交卷后自评。'
}
function fillTopics() {
  const topics=[...new Set(Q.filter(q=>(page==='归档'?q.archived&&!q.retired:active(q))&&(!bank||q.bank===bank)).map(q=>q.topic))]
  if (!topics.includes(topicFilter)) topicFilter=''
  $('topicFilter').innerHTML='<option value="">全部知识点</option>'+set(topics,topicFilter)
}
function clearFilters() {
  questionSort='默认排序'
  bank=word=typeFilter=topicFilter=''
  tagFilter=[]
  requireAllTags=false
  filter='全部状态'
  listIndex=0
  manager()
}
function matchesState(q,state) {
  if (state==='反复答错') return Number(q.errors)>=2
  if (state==='可移出错题本') return consolidated(q)
  if (state==='有笔记') return !!q.memo?.trim()
  if (state==='全部状态' || state===status(q)) return true
  if (state.startsWith('标签 · ')) return q.tags?.includes(state.slice(5))
  return {'到期复习':due(q),'曾错':!!q.errors,'错题本':q.book,'易错':q.hard,'错题本或易错':q.book||q.hard,'收藏':q.star}[state]
}
function questionRow(i,archive) {
  const q=Q[i]
  const info=[q.bank,q.topic,q.method,questionType(q),q.book&&'错题本',q.hard&&'易错',q.star&&'收藏',q.memo?.trim()&&'有笔记',Number(q.errors)>0&&'错 '+Number(q.errors)+' 次',consolidated(q)&&'已连续答对',
    due(q)?'待复习':q.due&&'复习 '+dateLabel(q.due),...(q.tags||[])].filter(Boolean)
  return `<div class="q-row">
    <label><input type="checkbox" value="${i}" ${selectedIds.has(i)?'checked':''} onchange="selectQuestion(${i},this.checked)">
      <span class="grow"><span class="q-title">${q.image?icon('image-plus',16):''}${rich(q.title)}</span><small>${esc(info.join(' · '))}</small></span>
    </label>
    <span class="result-tag ${q.ok==null?'':q.ok?'good':'bad'}">${status(q)}</span>
    <button class="quiet icon-button" title="查看题目和历史" aria-label="查看第 ${i+1} 道题" onclick="inspectQuestion(${i})">${icon('eye',18)}</button>
    ${archive?'':`<button class="quiet icon-button list-star" id="star-${i}" title="${q.star?'取消收藏':'收藏'}" aria-pressed="${!!q.star}" aria-label="收藏第 ${i+1} 道题" onclick="toggleListStar(${i})">${icon('star',17)}</button>
      <button class="quiet edit-item" onclick="editor(${i})">${icon('pencil',16)}<span>编辑</span></button>`}
  </div>`
}
const currentCriteria=()=>({bank,topic:topicFilter,type:typeFilter,state:filter||'全部状态',word,tags:tagFilter,allTags:requireAllTags})
function matchingIds(criteria=currentCriteria(),archive=page==='归档') {
  const {bank,topic,type,state='全部状态',word='',tags=[],allTags}=criteria
  const words=searchTerms(word)
  return Q.flatMap((q,i)=>{
    if (archive ? !q.archived || q.retired : !active(q) || !matchesState(q,state||'全部状态')) return []
    if ((bank && bank!==q.bank) || (topic && q.topic!==topic) || (type && questionType(q)!==type)) return []
    if (tags?.length && !(allTags?tags.every(t=>q.tags?.includes(t)):tags.some(t=>q.tags?.includes(t)))) return []
    if (words.length) {
      const haystack=normalizedSearch([q.bank,q.title,q.topic,q.method,...q.options,...q.tags||[],q.memo,q.why,q.reference,q.note].join(' '))
      if (!words.every(w=>haystack.includes(w))) return []
    }
    return [i]
  })
}
function savedRows() {
  return (db.saved||[]).map((s,i)=>{
    const where=[s.bank||'全部题库',s.topic,s.type,s.state&&s.state!=='全部状态'?s.state:'',s.word&&'搜索「'+s.word+'」',
      s.tags?.length&&s.tags.join(s.allTags?' 且 ':' 或 ')].filter(Boolean)
    const detail=s.kind==='paper' ? '试卷 · 固定 '+s.items.length+' 题' :
      '筛选 · '+where.join(' · ')+(s.random?' · 随机 '+s.amount+' 题':' · 全部')+(s.exam?s.minutes?' · 考试 '+s.minutes+' 分钟':' · 考试':'')
    return `<div class="row line"><div class="grow"><b>${esc(s.name)}</b><br><small>${esc(detail)}</small></div>
      <button class="quiet icon-button" aria-label="删除${esc(s.name)}" onclick="deleteSaved(${i})">${icon('trash-2')}</button>
      <button class="soft" aria-label="开始${esc(s.name)}" onclick="startSaved(${i})">开始${icon('arrow-right',16)}</button></div>`
  }).join('')
}
function savedBlock() {
  if (!db.saved?.length || page==='归档') return ''
  return `<details class="saved-block"><summary>保存的练习（${db.saved.length}）</summary>${savedRows()}</details>`
}
function savedHome() {
  if (!db.saved?.length) return ''
  return `<details class="paused" open><summary>${icon('bookmark',16)}保存的练习（${db.saved.length}）</summary>${savedRows()}</details>`
}
function savePractice() {
  if (!filteredIds.length) { notify('当前没有可保存的题目'); return }
  const chosen=selected()
  const paperCount=chosen.length||filteredIds.length
  openModal('保存练习',`<label>名称<input id="saveName" maxlength="24" placeholder="如 考前遗传学" autofocus></label>
    <p id="saveProblem" class="error-text" role="alert"></p>
    <label class="row save-random"><input id="saveRandom" type="checkbox">筛选每次随机抽取</label>
    <label>随机题数<input id="saveAmount" type="number" min="1" max="${filteredIds.length}" value="${Math.min(filteredIds.length,count)}"></label>
    <p class="muted">筛选下次按当前题库重新匹配。试卷固定${chosen.length?'已勾选':'当前匹配'}的 ${paperCount} 题和顺序。考试、选项乱序和时长沿用上方设置。</p>
    <div class="row dialog-actions"><button class="primary" onclick="commitSaved('filter')">保存筛选</button>
      <button onclick="commitSaved('paper')">保存试卷 · ${paperCount} 题</button></div>`)
}
function commitSaved(kind) {
  const name=$('saveName').value.trim()
  const problem=$('saveProblem')
  if (!name || name.length>24) { problem.textContent='请填写 1 至 24 个字的名称。'; return }
  db.saved ??= []
  if (db.saved.some(s=>s.name===name)) { problem.textContent='已有同名练习，请换一个名称。'; return }
  if (db.saved.length>=30) { problem.textContent='最多保存 30 组练习。请先删除不用的。'; return }
  const entry={name,kind,exam:examMode,shuffle:shuffleMode,minutes:examMode?examMinutes:0}
  if (kind==='paper') entry.items=(selected().length?selected():filteredIds).slice()
  else {
    const amount=Math.floor(Number($('saveAmount').value))
    Object.assign(entry,currentCriteria(),{tags:[...tagFilter],random:!!$('saveRandom').checked,
      amount:Math.min(10000,filteredIds.length,Math.max(1,amount||1))})
  }
  if(cloudEnabled)entry.entryId=crypto.randomUUID()
  db.saved.push(entry)
  if (!save()) { db.saved.pop(); problem.textContent='未能保存，请检查存储空间。'; return }
  modal.close()
  manager()
  notify(kind==='paper'?'已保存试卷':'已保存筛选')
}
function deleteSaved(index) {
  const item=db.saved?.[index]
  if (!item) return
  ask('删除「'+item.name+'」？','只删除这组保存的练习，题目和作答记录保留。','删除',()=>{
    const previous=db.saved.slice()
    db.saved.splice(index,1)
    if (!db.saved.length) delete db.saved
    if (!save()) { db.saved=previous; notify('未能删除，请检查存储空间'); return }
    render()
  },true)
}
function startSaved(index) {
  const item=db.saved?.[index]
  if (!item) return
  const settings={exam:!!item.exam,shuffle:!!item.shuffle,minutes:item.exam?item.minutes||0:0}
  if (item.kind==='paper') {
    const items=item.items.filter(id=>Q[id]&&active(Q[id]))
    const dropped=item.items.length-items.length
    if (!items.length) { notify('试卷中的题目都已归档或被新版本替换'); return }
    if (dropped) notify('已跳过 '+dropped+' 道不再练习的题目')
    start(items,false,items.length,null,settings)
    return
  }
  const pool=matchingIds(item,false)
  if (!pool.length) {
    notify('这个筛选现在没有匹配的题目')
    return
  }
  const n=item.random?Math.min(item.amount||pool.length,pool.length):pool.length
  start(pool,!!item.random,n,null,settings)
}
function renderQuestions(index=0) {
  const archive=page==='归档'
  filteredIds=orderQuestions(matchingIds())
  filterSummary()
  app.querySelectorAll('[data-state]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.state===filter)))
  reviewAction()
  selectedIds=new Set(selected())
  listIndex=Math.min(index,Math.max(0,Math.ceil(filteredIds.length/pageSize)-1))
  if (page==='复习') document.querySelectorAll('.quick-item').forEach((btn,k)=>{
    btn.setAttribute('aria-pressed',String(shortcutsData[k][0]===filter))
  })
  if ($('modeTip')) $('modeTip').textContent=examMode?'交卷后统一判分':studyPreferences.confirm?'选好后确认判分':'单选、判断即时判分'
  if (!filteredIds.length) {
    const hitFilter=word||bank||topicFilter||typeFilter||tagFilter.length
    const done=!hitFilter && filter==='到期复习'
    const title=hitFilter?'没有匹配的题目':archive?'暂无归档题目':done?'今天的到期题已完成':
      filter==='错题本'?'错题本还是空的':filter==='全部状态'?'还没有题目':'没有符合条件的题目'
    const cta=done && Q.some(q=>active(q)&&q.ok==null)?`<button class="primary" onclick="start(ids().filter(i=>Q[i].ok==null),true,batchSize())">练习新题${icon('arrow-right',16)}</button>`:
      archive&&!hitFilter?backBtn("go('题库')",'返回题库'):
      hitFilter||filter!=='全部状态'?'<button onclick="clearFilters()">清空筛选</button>':
      `<button onclick="go('导入')">导入题库</button>`
    const message=done?'到期后会自动出现在这里。':''
    $('results').innerHTML=done&&page==='复习'?`<div class="review-rest">${icon('circle-check',20)}<span>${message}</span>${cta}</div>`:
      empty(title,message,cta,done?'circle-check':'inbox')
    return
  }
  const n=filteredIds.length
  $('results').innerHTML=`<div class="row batch-bar">
    <label class="row select-all"><input type="checkbox" id="allRows" onchange="selectAll(this.checked)">全选</label>
    <b id="totalSelected" class="grow" role="status"></b>
    <button id="clearSelection" class="link" onclick="selectAll(false)" hidden>取消选择</button>
    ${archive?'':`<div class="row practice-actions">
      <div class="random-group"><input aria-label="抽题数量" type="number" inputmode="numeric" min="1" max="${n}" value="${Math.min(n,count)}" id="amount" onchange="setAmount()">
      <button onclick="practiceMatched(true)" title="从所有匹配题目中随机抽取">${icon('shuffle',16)}随机抽题</button></div>
      <button class="primary" id="practice" onclick="practiceMatched(false)">全部练习</button></div>`}
    <div class="row tools" id="tools" hidden>
      ${archive?`<button onclick="batch('restore')">${icon('archive-restore',15)}恢复所选</button>`:`
      <button onclick="batchMarks()">${icon('tags',15)}批量标记</button>
      <button onclick="batch('add')">加入错题本</button>
      <button onclick="batch('remove')">移出错题本</button>
      <button onclick="batch('archive')">${icon('archive',15)}归档</button>`}
    </div></div>
    <div class="questions">${filteredIds.slice(listIndex*pageSize,(listIndex+1)*pageSize).map(i=>questionRow(i,archive)).join('')}</div>
    ${pager(n,listIndex,pageSize,'changeListPage')}`
  selectionChanged()
}
function setAmount() {
  const input=$('amount')
  const raw=Math.floor(Number(input.value))
  count=Math.min(filteredIds.length,Math.max(1,raw||1))
  input.value=count
  if (raw>count) notify('当前最多可抽 '+count+' 题')
}
function practiceMatched(random) {
  const chosen=selected()
  const pool=random || !chosen.length ? filteredIds : chosen
  if (random) setAmount()
  const run=()=>start(pool,random,random ? count : pool.length,null,{exam:examMode,shuffle:shuffleMode,minutes:examMode?examMinutes:0})
  if(!random&&!chosen.length&&pool.length>100) {
    openModal('整组练习 '+pool.length+' 题？',`<p>题目较多，可以先练一小组。保存退出后能从原处继续。</p>
      <div class="row end dialog-actions"><button id="startAll">练习全部 ${pool.length} 题</button>
      <button id="startSmall" class="primary" autofocus>先练 ${batchSize()} 题</button></div>`)
    $('startAll').onclick=run
    $('startSmall').onclick=()=>start(pool,false,batchSize(),null,{exam:examMode,shuffle:shuffleMode,minutes:examMode?examMinutes:0})
    return
  }
  run()
}
function changeListPage(i) {
  renderQuestions(i)
  $('results').scrollIntoView({block:'start'})
}
function selectQuestion(i,on) {
  if (on) selectedIds.add(i)
  else selectedIds.delete(i)
  selectionChanged()
}
function selectAll(on) {
  selectedIds=new Set(on ? filteredIds : [])
  document.querySelectorAll('.questions input[type=checkbox]').forEach(el=>el.checked=on)
  selectionChanged()
}
function selectionChanged() {
  reviewAction()
  if ($('modeTip')) $('modeTip').textContent=examMode?'交卷后统一判分':studyPreferences.confirm?'选好后确认判分':'单选、判断即时判分'
  if (!$('allRows')) return
  const n=selectedIds.size
  $('allRows').indeterminate=n>0&&n<filteredIds.length
  $('allRows').checked=n===filteredIds.length
  $('totalSelected').textContent=n?'已选 '+n+' / '+filteredIds.length+' 题':'匹配 '+filteredIds.length+' 题'
  $('tools').hidden=!n
  $('clearSelection').hidden=!n
  if ($('practice')) {
    $('practice').textContent=n ? '练习所选' : '全部练习'
    if (n) $('modeTip').textContent='随机抽题面向全部匹配项'
  }
}
function batch(action) {
  const items=selected()
  if (!items.length) return
  const apply=async ()=>{
    const next=Q.slice()
    for (const i of items) {
      next[i]={...Q[i]}
      if (action==='archive'||action==='restore') next[i].archived=action==='archive'
      else next[i].book=action==='add'
    }
    if (!await replaceQuestions(next)) return
    selectedIds.clear()
    manager()
    notify('已'+({archive:'归档',restore:'恢复',add:'加入错题本',remove:'移出错题本'})[action]+' '+items.length+' 题')
  }
  if (action==='archive') ask('归档所选 '+items.length+' 道题？','题目将从日常列表中移除，原作答与标记保留。可在「已归档」中恢复。','确认归档',apply)
  else apply()
}
function inspectQuestion(i) {
  const q=Q[i], attempts=(db.attempts||[]).filter(a=>a.id===i).sort((a,b)=>a.time-b.time)
  openModal('题目详情',`<small>${esc([q.bank,q.topic,q.method,questionType(q)].filter(Boolean).join(' · '))}</small>
    <h3 class="notes">${rich(q.title)}</h3>${questionImage(q)}
    <div class="notes">${rich(q.options.map((o,j)=>ABC[j]+'. '+o).join('\n'))}</div>
    <details><summary>查看答案和解析</summary><p class="notes">${isWritten(q)?'参考答案 '+rich(q.reference):'答案 '+esc(q.answer)}</p>${q.why?`<p class="notes">${rich(q.why)}</p>`:isWritten(q)?'':'<p>暂无解析</p>'}</details>
    ${window.kwizReader?.links(i)||''}
    <h3>作答 ${attempts.length} 次，答错 ${attempts.filter(a=>!a.ok).length} 次</h3>
    ${attempts.slice(-10).reverse().map(a=>`<div class="line"><small>${dateTime(a.time)}　${isWritten(q)?'自评':''}${a.ok?'正确':'错误'}　${isWritten(q)?esc(a.response||'纸上作答'):'已选 '+esc(a.pick)}</small>
      ${durationInfo(a)}${a.reason||a.reflection?`<div class="notes">${esc([a.reason,a.reflection].filter(Boolean).join(' · '))}</div>`:''}</div>`).join('')}
    ${q.memo?`<p class="notes">${rich(q.memo)}</p>`:''}
    ${q.archived?'':`<div class="row end dialog-actions"><button onclick="modal.close();editor(${i})">编辑</button>
      <button class="primary" onclick="start([${i}])">练习此题</button></div>`}`)
}

function toggleFilters(){
  filtersOpen=!filtersOpen
  const button=$('toggleFilters')
  button.closest('.manager').dataset.expanded=String(filtersOpen)
  button.setAttribute('aria-expanded',String(filtersOpen))
  button.innerHTML=icon('list-filter',17)+(filtersOpen?'收起':'筛选')
}
function filterSummary(){
  const box=$('filterSummary')
  if(!box)return
  const settings=[bank,topicFilter,typeFilter,filter!=='全部状态'&&filter,questionSort!=='默认排序'&&questionSort,
    examMode&&(examMinutes?`限时 ${examMinutes} 分钟`:'模拟考试'),shuffleMode&&'选项乱序'].filter(Boolean)
  box.textContent=settings.join(' · ')
  box.closest('.manager').dataset.filtered=String(!!(word||settings.length||tagFilter.length))
}
