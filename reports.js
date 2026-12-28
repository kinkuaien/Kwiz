function historyRows(offset, size) {
  const records=new Map((db.reports||[]).map((r,i)=>[r.no,i]))
  return db.history.slice(offset,offset+size).map((label,k)=>{
    const index=records.get(db.history.length-offset-k)
    const r=db.reports?.[index]
    if (!r) return `<div class="line row"><span class="grow">${esc(label)}</span><small>旧版摘要</small></div>`
    const {right,auto,self,selfRight,pending,left}=tally(r)
    return `<button class="history-row line" onclick="historyIndex=${index};go('回顾')">
      <span class="tint ${r.exam?'gold':'blue'}">${icon(r.exam?'clipboard-paste':'book-open-check',20)}</span>
      <span class="grow"><b>${esc(runBank(r))} · ${runType(r)}</b><small>${dateTime(r.at)}　${timeLabel(r.elapsed||0)}</small></span>
      <span class="record-stat"><b>${auto?percent(right,auto):self?'自评 '+selfRight+' / '+self:pending?'待自评':'未提交'}</b>
      <small>${pending?'待自评 '+pending+' 题':auto?'客观 '+right+' / '+auto:self?'已评 '+self+' 题':''}${left?'　未交 '+left:''}</small></span>
      ${icon('chevron-right',17)}</button>`
  }).join('')
}
let historyPageIndex=0
function historyPage(index=historyPageIndex) {
  const size=20
  historyPageIndex=Math.min(index,Math.max(0,Math.ceil(db.history.length/size)-1))
  app.innerHTML=`<div class="narrow">${backBtn("go('统计')",'学习统计')}
    <h1>练习记录</h1><section class="panel recent">${historyRows(historyPageIndex*size,size)||empty('还没有练习记录')}
    ${pager(db.history.length,historyPageIndex,size,'historyPage')}</section></div>`
  scrollTo(0,0)
}
let statWindow=7
let statDays=[], statTopics=[]
function stats(){
  const attempts=db.attempts||[]
  const {days,today,streak}=studyDays(statWindow)
  statDays=days
  const from=+days[0].date, until=shiftDay(+today.date,1)
  const byTime=attempts.map((a,index)=>({a,index})).sort((x,y)=>x.a.time-y.a.time||x.index-y.index)
  const latest=byTime.slice(-20).reverse()
  const groups=new Map(), first=new Map()
  let graded=0, right=0, self=0,selfRight=0
  for(const {a} of byTime){
    const q=Q[a.id], written=isWritten(q)
    if(!written){
      if(!first.has(a.id))first.set(a.id,a.ok)
      graded++;right+=Number(a.ok)
    }else{self++;selfRight+=Number(a.ok)}
    if(!active(q)||a.time<from||a.time>=until)continue
    const key=JSON.stringify([q.bank,q.topic,written])
    if(!groups.has(key))groups.set(key,{id:a.id,total:0,right:0,missed:new Set()})
    const g=groups.get(key)
    g.total++
    g.right+=Number(a.ok)
    if(!a.ok)g.missed.add(a.id)
  }
  statTopics=[...groups.values()].sort((a,b)=>a.right/a.total-b.right/b.total||b.total-a.total)
  const metrics=[['今日作答',today.total+' 次'],['累计作答',attempts.length+' 次'],
    ['客观题正确率',percent(right,graded)],['首次正确率',percent([...first.values()].filter(Boolean).length,first.size)]]
  const activeDays=days.filter(d=>d.total).length,total=days.reduce((n,d)=>n+d.total,0)
  const duration=days.reduce((n,d)=>n+d.duration,0)
  const enough=days.filter(d=>d.ids.size>=dailyGoal()).length
  const max=Math.max(1,...days.map(d=>d.total))
  const period=statWindow+' 天'
  const recommend=statTopics.find(group=>group.missed.size)
  const plan=suggestedStudy(Q.filter(active),today)
  app.innerHTML=`<div class="row between page-head"><h1>学习统计</h1><button onclick="go('历史')">${icon('history')}练习记录</button></div>
    <div class="metrics panel">${metrics.map(([label,value])=>`<div><small>${label}</small><b>${value}</b></div>`).join('')}</div>
    <p class="muted stat-explain">累计作答含加练和旧版本。首次正确率按客观题每个版本的首次作答计算。
      ${self?`<b>自评 ${self} 次，答对 ${selfRight} 次，单独统计。</b>`:''}</p>
    <div class="section-head study-trend"><h2>学习趋势</h2>
      <div class="row period" role="group" aria-label="统计范围">${[7,30].map(n=>`<button aria-pressed="${statWindow===n}" onclick="setPeriod(${n})">近 ${n} 天</button>`).join('')}</div></div>
    <div class="stat-grid">
    <section class="panel calendar-panel">
      <div class="row between"><h3>已练 ${activeDays} 天 · 共 ${total} 次</h3>
      <small>${duration?'答题用时 '+timeLabel(duration):'连续学习 '+streak+' 天'}</small></div>
      <div class="study-calendar" role="group" aria-label="按日期查看作答">
        ${(statWindow===7?days.map(d=>'日一二三四五六'[d.date.getDay()]):[...'一二三四五六日']).map(label=>`<small>${label}</small>`).join('')}
        ${days.map(({date,total,ids},i)=>{
          const intensity=total?Math.min(4,Math.ceil(total/max*4)):0
          const title=dateLabel(date)+'，作答 '+total+' 次，练习 '+ids.size+' 题'
          return `<button class="heat-${intensity}" aria-label="${title}" title="${title}" ${i===0&&statWindow!==7?`style="grid-column:${date.getDay()||7}"`:''}
            ${+date===+today.date?'aria-current="date"':''} onclick="dayReport(${i})">${date.getDate()}${ids.size>=dailyGoal()?icon('check',11):''}</button>`
        }).join('')}</div>
      <div class="calendar-caption"><span>少</span>${[0,1,2,3,4].map(i=>`<i class="heat-${i}"></i>`).join('')}<span>多</span>
        <span class="push">${icon('check',14)}按当前目标达标 ${enough} 天</span>
      </div>
      <button class="link" onclick="planSettings()">${icon('target',16)}每日目标 ${dailyGoal()} 题 · 已连续学习 ${streak} 天${icon('chevron-right',14)}</button>
    </section>
    <section class="panel stats-list"><h3>知识点正确率</h3><small>近 ${period}，按在用题目的正确率从低到高排列。</small>
    ${recommend?`<button class="soft full focus-topic" onclick="drillMissed(${statTopics.indexOf(recommend)})">${icon('target',17)}<span>重练「${esc(Q[recommend.id].topic)}」错题 · ${Math.min(recommend.missed.size,batchSize())} 题</span>${icon('arrow-right',16)}</button>`:''}
    <div>${statTopics.map(({id,total,right},i)=>`<div class="row line">
      <div class="grow"><b>${esc(Q[id].topic)}</b>　<small>${esc(Q[id].bank)}</small>
        ${meter(right,total,'答对')}<small>${isWritten(Q[id])?'自评':'客观题'}答对 ${right} / ${total}　${percent(right,total)}</small></div>
      <button class="soft" onclick="topicDrill(${i})">专项练习</button></div>`).join('') ||
      empty('近 '+period+' 还没有在用题目的记录','练习后可在这里按知识点复盘。',`<button class="primary" onclick="${plan.action}">${plan.cta}</button>`,'chart-no-axes-column')}</div></section>
    </div>
    <div id="reasonStats">${reasonStats()}</div>
    <div class="section-head"><h2>最近 20 次作答</h2></div>
    <section class="panel recent">${latest.map(({a,index})=>`<details class="review-item">
      <summary><span class="result-tag ${a.ok?'good':'bad'}">${a.ok?'正确':'错误'}</span><span class="grow">${rich(Q[a.id].title)}<small>${dateTime(a.time)}　${isWritten(Q[a.id])?'自评':'原题选项 · 已选 '+esc(a.pick)+'　答案 '+esc(Q[a.id].answer)}</small></span></summary>
      ${questionImage(Q[a.id])}<div class="notes">${isWritten(Q[a.id])?rich('我的作答　'+(a.response||'纸上作答')+'\n参考答案　'+Q[a.id].reference):rich(Q[a.id].options.map((o,k)=>ABC[k]+'. '+o).join('\n'))}</div>
      <div class="notes why">${rich(Q[a.id].why||'暂无解析')}</div>
      ${window.kwizReader?.links(a.id)||''}${durationInfo(a)}${a.ok?'':reflection(index)}</details>`).join('')||empty('还没有作答记录')}</section>`
}
function setPeriod(n){
  statWindow=n
  const y=scrollY
  stats()
  app.querySelector('.period [aria-pressed=true]')?.focus({preventScroll:true})
  scrollTo(0,y)
}
function dayReport(i){
  const d=statDays[i]
  const rows=(db.attempts||[]).filter(a=>localDay(a.time)===+d.date).sort((a,b)=>b.time-a.time)
  const missed=[...new Set(rows.filter(a=>!a.ok&&active(Q[a.id])).map(a=>a.id))]
  openModal(dateLabel(d.date)+' 的学习记录',`<div class="day-overview">
      <p>练习 ${d.ids.size} 道题，共作答 ${d.total} 次，客观题正确率 ${percent(d.right,d.auto)}。${d.duration?'用时 '+timeLabel(d.duration)+'。':''}</p>
      ${missed.length?`<button class="primary full" id="dayRetry">重练当天错题 · ${Math.min(batchSize(),missed.length)} 题</button>`:''}
      ${rows.slice(0,50).map(a=>`<div class="row line">
        <span class="result-tag ${a.ok?'good':'bad'}">${a.ok?'正确':'错误'}</span><div class="grow"><small>${esc(Q[a.id].topic)}</small><div class="q-title">${rich(Q[a.id].title)}</div></div>
        <button class="icon-button quiet" aria-label="查看第 ${a.id+1} 道题" onclick="inspectQuestion(${a.id})">${icon('eye',17)}</button>
        </div>`).join('')||'<p>这天还没有作答记录。</p>'}
      ${rows.length>50?'<p>显示最近 50 次作答，统计包含全部记录。</p>':''}</div>`)
  if($('dayRetry'))$('dayRetry').onclick=()=>start(missed,true,batchSize())
}
function topicDrill(i){
  const q=Q[statTopics[i].id]
  start(ids().filter(j=>same(q,Q[j])&&isWritten(q)===isWritten(Q[j])),true,batchSize())
}
function drillMissed(i){
  start([...statTopics[i].missed],true,batchSize())
}
let reviewing = null
function report(r, historical=false) {
  r.flags ??= []
  r.picks ??= []
  const t=tally(r), wrong=t.wrong+t.selfWrong, right=t.right+t.selfRight
  const left=t.left, flagged=r.flags.filter(Boolean).length
  const onlyWritten=r.items.every(id=>isWritten(Q[id]))
  const n=onlyWritten?t.self:t.auto, correct=onlyWritten?t.selfRight:t.right
  const incorrect=new Map()
  const mixed=r.items.some(id=>Q[id].bank!==Q[r.items[0]].bank)
  r.items.forEach((id,k)=>{
    if (r.scores[k]!==false) return
    const topic=(mixed?Q[id].bank+' / ':'')+Q[id].topic
    incorrect.set(topic,(incorrect.get(topic)||0)+1)
  })
  const categories=[['全部',r.items.length],['答错',wrong],['未提交',left],['存疑',flagged],['答对',right]]
  if (t.pending) categories.push(['待自评',t.pending])
  reviewing={r,historical,category:0}
  app.innerHTML=`<div class="narrow report">
    ${historical?backBtn("go('历史')",'练习记录'):''}
    <section class="panel summary">
    <div class="summary-main">
      <div class="score" style="--score:${n?100*correct/n:0}%">
        <div><b>${percent(correct,n)}</b><small>${onlyWritten?'自评正确率':'客观正确率'}</small></div></div>
      <div class="grow"><small>${esc(runBank(r))} · ${runType(r)}${r.elapsed!=null?' · '+timeLabel(r.elapsed):''}</small>
      <h1>${historical?'练习回顾':r.expired?'时间到，已交卷':r.exam?'已交卷':'本组练习完成'}</h1>
      <p>共 ${r.items.length} 题，${onlyWritten?'':`客观题答对 ${t.right} 题，答错 ${t.wrong} 题，`}未提交 ${left} 题。</p>
      ${t.self||t.pending?`<p>自评答对 ${t.selfRight} 题，答错 ${t.selfWrong} 题，待自评 ${t.pending} 题。</p>`:''}
      <small>${r.at?dateTime(r.at)+'　':''}${r.expired?'限时自动交卷':'正确率仅统计已判分的题目'}</small></div></div>
    ${t.pending?`<button class="soft full pending-cta" onclick="showPending()">对照参考答案自评 · ${t.pending} 题${icon('chevron-right',16)}</button>`:''}
    ${wrong?`<p class="weak">错题分布　${[...incorrect].sort((a,b)=>b[1]-a[1]).map(([t,n])=>esc(t)+' '+n+' 题').join('、')}</p>`:''}
    <div class="row report-actions">
      ${wrong?'<button class="soft" onclick="retry(1)">重练错题</button>':''}
      ${left?'<button class="soft" onclick="retry(2)">补做未答</button>':''}
      ${flagged?'<button onclick="retry(3)">重练存疑题</button>':''}
      <button onclick="retry(0)">${icon('rotate-ccw',16)}再练一遍</button>
      ${historical?'':`<button class="primary push" onclick="leaveResult()">${r.parent?'回到原题':'返回首页'}${icon('arrow-right',16)}</button>`}
    </div></section>
    <div class="section-head"><h2>逐题回顾</h2></div>
    <section class="panel">
      <div class="row segments" id="reviewFilters">${categories.map(([label,n],i)=>
        `<button ${n?'':'disabled'} aria-pressed="${i===0}" onclick="reviewList(${i})">${label} ${n}</button>`).join('')}</div>
      <div id="reviewItems"></div>
    </section></div>`
  reviewList(0)
}
function leaveResult() {
  db.run=db.run.parent || db.suspended?.shift() || null
  const parent=!!reviewing.r.parent
  const y=parent ? db.run.returnY : null
  if (parent) delete db.run.returnY
  save()
  go(parent?'练习':'首页')
  if (Number.isFinite(y)) scrollTo(0,y)
}
function matchResult(r,k,category) {
  const pending=awaitingMark(r,k)
  return [true,r.scores[k]===false,r.scores[k]==null&&!pending,!!r.flags[k],r.scores[k]===true,pending][category]
}
function showPending() {
  reviewList(5)
  $('reviewFilters').scrollIntoView({block:'start'})
}
function retry(category) {
  const {r,historical}=reviewing
  const pool=r.items.filter((id,k)=>matchResult(r,k,category))
  const items=pool.filter(id=>active(Q[id]))
  if (!items.length) { notify('这些题已归档或有新版本，请到题库查看'); return }
  const restart=()=>start(items,false,items.length,historical?null:r.parent)
  if (items.length!==pool.length) ask('部分题目已归档或更新','仅重练仍在使用的 '+items.length+' 道题。','继续练习',restart)
  else restart()
}
function reviewList(category,index=0) {
  const {r}=reviewing, size=20
  reviewing.category=category
  $('reviewFilters').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===category)))
  const matches=r.items.flatMap((id,k)=>matchResult(r,k,category)?[k]:[])
  index=Math.min(index,Math.max(0,Math.ceil(matches.length/size)-1))
  reviewing.index=index
  $('reviewItems').innerHTML=matches.slice(index*size,(index+1)*size).map(k=>{
    const id=r.items[k], q=Q[id], score=r.scores[k]
    return `<details class="review-item" ${category===5 && k===matches[index*size]?'open':''}>
      <summary><span class="result-tag ${score==null?'':score?'good':'bad'}">${score==null?(awaitingMark(r,k)?'待自评':'未提交'):score?'答对':'答错'}</span>
      <span class="grow">${k+1}. ${rich(q.title)}${r.flags[k]?' <span class="pill">存疑</span>':''}</span></summary>
      ${questionImage(q)}${isWritten(q)?writtenBody(q,r,k):`<div class="options">${answersHTML(q,r,k,true)}</div>`}
      ${awaitingMark(r,k)?`<div class="row">${selfButtons(k,true)}</div>`:''}
      ${explanation(q,r,k)}${personalTools(id,'review'+k)}</details>`
  }).join('')+pager(matches.length,index,size,'reviewPage')
}
function reviewPage(index) {
  reviewList(reviewing.category,index)
  $('reviewFilters').scrollIntoView({block:'start'})
}
