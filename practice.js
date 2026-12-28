// Rounded 2×2 answer-sheet glyph, same stroke language as the Lucide set.
const sheetGlyph = `<svg aria-hidden="true" class="glyph" width="22" height="22" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2.2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2.2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2.2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2.2" /></svg>`
const runType = r => r.exam ? '模拟考试' : r.parent || r.extra ? '同类加练' : '随堂练习'
const runBank = r => {
  const first = Q[r.items[0]].bank
  return r.items.every(i=>Q[i].bank===first) ? first : '综合练习'
}
const hasRun = r => r && (r.pos < r.items.length || r.parent)
const submitted = (r,k) => r.exam && r.pos < r.items.length ?
  (isWritten(Q[r.items[k]]) ? writtenReady(r,k) : !!(r.picks?.[k] || (k===r.pos && r.pick))) : r.scores[k]!=null
const countDone = r => r.items.reduce((sum,id,k)=>sum+Number(submitted(r,k)),0)
function shuffled(array) {
  const items = [...array]
  for (let i=items.length-1; i>0; i--) {
    const j=Math.floor(Math.random()*(i+1))
    ;[items[i],items[j]] = [items[j],items[i]]
  }
  return items
}
// Store and grade original letters. Only the displayed option order is shuffled.
function optionOrder(q, shuffle) {
  const letters = ABC.slice(0,q.options.length)
  if (!shuffle || questionType(q)==='判断题' ||
    q.options.some(s=>/以上|上述|下述|前[两二三四五六七]项|[A-H]\s*[,、和与或及+]\s*[A-H]|all of (?:the )?above|none of (?:the )?above/i.test(s))) return letters
  return shuffled(letters).join('')
}
function displayOptions(r,k) {
  return r.order?.[k] || ABC.slice(0,Q[r.items[k]].options.length)
}
function displayAnswer(r,k,value) {
  return [...displayOptions(r,k)].map((c,i)=>value?.includes(c)?ABC[i]:'').join('')
}
function holdRun() {
  if (hasRun(db.run)) {
    db.suspended ??= []
    db.suspended.unshift(db.run)
  }
}
function start(pool, random=false, n=pool.length, parent=null, settings={}) {
  if (!pool.length) { notify('当前没有可练习的题目'); return }
  const items = (random ? shuffled(pool) : pool).slice(0,n)
  if (!items.length) return
  pauseClock()
  if (parent) {
    parent.extraIds = [...new Set([...(parent.extraIds || []),...items])]
    if (parent===db.run) parent.returnY=scrollY
  }
  else holdRun()
  db.run = {items,exam:!!settings.exam,picks:[],pick:'',pos:0,scores:[],flags:[],elapsed:0,parent}
  if (cloudEnabled) db.run.runId=crypto.randomUUID()
  if (settings.exam && settings.minutes>0) db.run.limit=settings.minutes*60000
  if (settings.shuffle) db.run.order = items.map(i=>optionOrder(Q[i],true))
  save()
  go('练习')
}
function pausedRuns() {
  if (!db.suspended?.length) return ''
  return `<details class="paused panel"><summary>${icon('pause',16)}其他已暂停的练习（${db.suspended.length}）</summary>
    ${db.suspended.map((r,i)=>`<div class="row line">
      <div class="grow">${esc(runBank(r))} · ${runType(r)}<br>
      <small>${r.pos===r.items.length ? '加练已完成，原题待继续' : '第 '+(r.pos+1)+' / '+r.items.length+' 题'}</small></div>
      <button class="quiet icon-button" aria-label="移除第 ${i+1} 组暂停练习" onclick="discardRun(${i})">${icon('trash-2')}</button>
      <button class="soft" onclick="resumeRun(${i})">继续${icon('arrow-right',16)}</button></div>`).join('')}</details>`
}
function resumeRun(index) {
  const [next] = db.suspended.splice(index,1)
  holdRun()
  db.run = next
  save()
  go('练习')
}
function discardRun(index) {
  ask('移除这组暂停的练习？','这组练习及关联的加练将不再能继续。已判分的作答和笔记会保留。','移除',()=>{
    db.suspended.splice(index,1)
    save()
    home()
  },true)
}

let clockRun, clockTick, lastTick
function remaining(r) {
  const left=r.deadline ? r.deadline-Date.now() : r.limit-(r.elapsed||0)
  return Math.max(0,Math.min(r.limit,left))
}
function clockText(r) {
  return timeLabel(r.limit ? Math.ceil(remaining(r)/1000)*1000 : r.elapsed||0)
}
function checkDeadline() {
  const r=db.run
  if (page==='练习' && r?.exam && r.limit && r.pos<r.items.length && !remaining(r)) {
    completeRun(true)
    return true
  }
  return false
}
function recordTime() {
  if (!clockRun) return
  const now = performance.now()
  const r=clockRun,k=r.pos
  if (k<r.items.length && r.scores[k]==null && !r.revealed?.[k]) {
    const delta=Math.max(0,Math.round(now-lastTick))
    r.times ??= []
    r.times[k]=(r.times[k]||0)+(r.limit?Math.min(delta,Math.max(0,r.limit-(r.elapsed||0))):delta)
  }
  clockRun.elapsed = clockRun.limit ? clockRun.limit-remaining(clockRun) :
    (clockRun.elapsed || 0) + Math.max(0,Math.round(now-lastTick))
  lastTick = now
}
function pauseClock() {
  cancelNext()
  recordTime()
  clearInterval(clockTick)
  clockRun = null
}
function startClock(r) {
  if (clockRun === r || document.hidden || window.cloudExpired || checkDeadline()) return
  pauseClock()
  clockRun = r
  lastTick = performance.now()
  clockTick = setInterval(()=>{
    if (checkDeadline()) return
    recordTime()
    if ($('elapsed')) {
      $('elapsed').textContent = clockText(r)
      if (r.limit) $('elapsed').parentElement.classList.toggle('ending',remaining(r)<=60000)
    }
  },r.limit?250:1000)
}
function exitStudy() {
  if (checkDeadline()) return
  pauseClock()
  delete db.run.deadline
  const saved = save()
  go('首页')
  if (saved) notify('已保存进度，可以随时继续')
}
function suspendClock() {
  if (!clockRun) return
  pauseClock()
  if (!stale) save()
}
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) suspendClock()
  else if (page === '练习' && db.run.pos<db.run.items.length) startClock(db.run)
  else if (page === '首页' && !loadingPictures) home()
})
window.addEventListener('pagehide',suspendClock)
window.addEventListener('pageshow',()=>{
  if (page === '练习' && db.run.pos<db.run.items.length) startClock(db.run)
})
function relatedItems(r,q) {
  if (r.parent) return []
  const seen = new Set([...r.items,...r.extraIds || []])
  const group=practiceGroup(q)
  const rank = a => group && group===practiceGroup(a) ? 0 : questionType(a)===questionType(q) ? 1 : 2
  const matches = ids().filter(i=>same(Q[i],q) && !seen.has(i))
  return shuffled(matches).sort((a,b)=>rank(Q[a])-rank(Q[b]) ||
    Number(Q[a].ok!=null)-Number(Q[b].ok!=null)).slice(0,3)
}
function jump(position) {
  if (checkDeadline()) return
  const r=db.run
  if (position<0 || position>=r.items.length) return
  if (modal.open) modal.close()
  recordTime()
  r.pos=position
  r.pick=r.picks[position] || ''
  save()
  quiz()
  app.focus({preventScroll:true})
  scrollTo(0,0)
}
function choose(c) {
  if (checkDeadline()) return
  const r=db.run, k=r.pos, q=Q[r.items[k]]
  if (!q || isWritten(q) || r.scores[k]!=null) return
  const original = displayOptions(r,k)[ABC.indexOf(c)]
  if (!original) return
  if (crossing || r.eliminated?.[k]?.includes(original)) return crossOption(r,k,original)
  r.pick=q.answer.length===1 ? (!instantChoice(r,q)&&r.pick===original?'':original) : r.pick.includes(original) ?
    r.pick.replace(original,'') : [...r.pick,original].sort().join('')
  r.picks[k]=r.pick
  if (instantChoice(r,q)) return submitPick()
  save()
  app.querySelectorAll('.option').forEach(btn=>{
    const picked = r.pick.includes(btn.dataset.letter)
    btn.classList.toggle('chosen',picked)
    btn.setAttribute('aria-pressed',String(picked))
  })
  if ($('submitPick')) $('submitPick').disabled = !r.pick
  refreshSheet(r)
}
function submitPick() {
  const r=db.run
  if (crossing || r.exam || !r.pick || r.scores[r.pos]!=null || r.pos>=r.items.length) return
  grade(r,r.pos)
  save()
  showFeedback()
  nextOnCorrect(r)
}
function showFeedback() {
  quiz()
  const feedback=$('feedback')
  feedback.focus({preventScroll:true})
  const rect = feedback.querySelector('.verdict').getBoundingClientRect()
  // Clean practice layout keeps the feedback under the options; only scroll when it is really off screen.
  const actions=document.querySelector('.study .actions')
  const limit=Math.min(innerHeight,actions?.getBoundingClientRect().top||innerHeight)-10
  const top=app.querySelector('.study-head')?.getBoundingClientRect().bottom||0
  if (rect.top<top || rect.bottom>limit) {
    const margin=Math.max(top,limit-210)
    window.scrollBy({top:rect.top-margin,behavior:'instant'})
  }
}
function grade(r,k,selfMark) {
  const id=r.items[k], q=Q[id], pick=r.picks[k]||''
  if (r.scores[k]!=null || (isWritten(q) ? typeof selfMark!=='boolean' : !pick)) return
  if (clockRun===r) recordTime()
  q.ok=isWritten(q)?selfMark:pick===q.answer
  db.attempts ??= []
  const attempt={id,time:Date.now(),pick,ok:q.ok}
  if(cloudEnabled)attempt.eventId=crypto.randomUUID()
  if (isWritten(q)) attempt.response=r.responses?.[k]||''
  if (r.times?.[k]!=null) attempt.duration=r.times[k]
  r.attemptIds ??= []
  r.attemptIds[k]=db.attempts.length
  db.attempts.push(attempt)
  if (!q.ok) { q.errors=(Number(q.errors)||0)+1; q.book=true }
  const next=new Date()
  const intervals=[1,3,7,14,30]
  q.stage=q.ok ? Math.min(Math.max(0,Math.trunc(Number(q.stage))||0)+1,4) : 0
  next.setDate(next.getDate()+intervals[q.stage])
  q.due=next.setHours(0,0,0,0)
  r.scores[k]=q.ok
}
function advance() {
  const r=db.run
  if (r.pos+1<r.items.length) return jump(r.pos+1)
  if (!r.exam) {
    const next=r.items.findIndex((_,k)=>k!==r.pos && r.scores[k]==null)
    if (next>=0) return jump(next)
  }
  finish()
}
function finish() {
  if (checkDeadline()) return
  const r=db.run
  if (!r || r.pos>=r.items.length) return
  cancelNext()
  const pending=r.items.filter((id,k)=>isWritten(Q[id]) && (r.exam?writtenReady(r,k):awaitingMark(r,k))).length
  const left=r.items.length-countDone(r)-(r.exam?0:pending), flagged=r.flags.filter(Boolean).length
  if (!r.exam && !left && !flagged && !pending) return completeRun()
  const next=r.items.findIndex((_,k)=>!submitted(r,k) && !awaitingMark(r,k))
  const flag=r.flags.findIndex(Boolean)
  openModal(r.exam?'检查并交卷':'结束练习？', `<p>共 ${r.items.length} 题，已答 ${r.items.length-left} 题，存疑 ${flagged} 题。</p>
    ${pending?`<p>其中 ${pending} 题可在结果页对照参考答案自评。</p>`:''}
    ${r.limit?'<p class="muted">检查期间继续计时，到时自动交卷。</p>':''}
    ${left?`<p class="callout">还有 ${left} 题未提交。未提交的题不计入正确率，可在结果页补做。</p>`:''}
    <div class="sheet-content">${sheetContent(r,0,left?'open':flagged?'flag':'all')}</div>
    <div class="row end dialog-actions"><button autofocus onclick="${left ? 'jump('+next+')' : flagged ? 'jump('+flag+')' : 'modal.close()'}">
    ${left?'继续未答题':flagged?'检查存疑题':'返回检查'}</button>
    <button class="primary" onclick="completeRun()">${r.exam?'确认交卷':'查看结果'}</button></div>`)
}
function completeRun(expired=false) {
  const r=db.run
  if (r.pos>=r.items.length) return
  if (modal.open) modal.close()
  pauseClock()
  if (expired || (r.limit && !remaining(r))) { r.expired=true; r.elapsed=r.limit }
  delete r.deadline
  if (r.exam) r.items.forEach((id,k)=>{
    if (isWritten(Q[id]) && writtenReady(r,k)) {
      r.revealed ??= []
      r.revealed[k]=true
    } else grade(r,k)
  })
  r.pos=r.items.length
  r.pick=''
  r.at=Date.now()
  r.no=db.history.length+1
  db.history.unshift(summaryText(r))
  db.reports ??= []
  // Freeze only the question IDs and session data, never copy a parent run or an attachment.
  const {parent,extraIds,...result}=r
  db.reports.unshift({...result,extra:!!parent})
  save()
  go('练习')
}
function toggleFlag() {
  if (checkDeadline()) return
  const r=db.run
  r.flags[r.pos]=!r.flags[r.pos]
  const on=!!r.flags[r.pos]
  for (const btn of document.querySelectorAll('[data-flag-toggle]')) {
    btn.setAttribute('aria-pressed',String(on))
    if (btn.classList.contains('head-icon')) {
      btn.setAttribute('aria-label',on?'取消存疑':'标记存疑')
      btn.title=on?'已存疑，点击取消':'存疑'
    } else btn.innerHTML=icon('bookmark',17)+(on?'已存疑':'存疑')
  }
  syncMoreDot(on)
  save()
  refreshSheet(r)
}
function syncMoreDot(on) {
  const more=document.querySelector('.study-more > summary')
  if (!more) return
  more.querySelector('.flag-dot')?.remove()
  if (on) more.insertAdjacentHTML('beforeend','<i class="flag-dot" aria-hidden="true"></i>')
}
// Top-bar 收藏 / 错题本: same question fields (q.star, q.book) as the personal tools in the feedback.
const headMarks={star:['收藏','取消收藏'],book:['加入错题本','移出错题本']}
function syncHeadMarks(id) {
  const q=Q[id]
  for (const [field,[off,on]] of Object.entries(headMarks)) {
    const btn=document.querySelector('.study-head [data-head-mark="'+field+'"]')
    if (!btn || !q) continue
    const active=!!q[field]
    btn.setAttribute('aria-pressed',String(active))
    btn.setAttribute('aria-label',active?on:off)
    btn.title=field==='star' ? (active?'已收藏，点击取消':'收藏') : (active?'已在错题本，点击移出':'加入错题本')
  }
}
function toggleHeadMark(field) {
  if (checkDeadline()) return
  const r=db.run, id=r?.items[r.pos], q=Q[id]
  if (!q || !(field in headMarks)) return
  if (q.retired) { notify('这是历史版本。个人标记可在题库的当前版本中修改。'); return }
  q[field]=!q[field]
  const saved=save()
  syncHeadMarks(id)
  const inner=$('feedback')?.querySelector('[data-mark="'+field+'"]')
  if (inner) inner.setAttribute('aria-pressed',String(!!q[field]))
  if ($('coach')) $('coach').innerHTML=coach(id)
  if (!saved) notify('未能保存，请导出备份')
}
const sheetSize=60
function personalTools(id, key) {
  const q=Q[id]
  if (q.retired) return '<small>这是历史版本。个人标记可在题库的当前版本中修改。</small>'
  return `<div class="personal-tools">
    <div class="row mark-row">${[['book','错题本','book-x'],['hard','易错','flag'],['star','收藏','star']].map(([field,label,s])=>
      `<button data-mark="${field}" aria-pressed="${!!q[field]}" onclick="markQuestion(${id},'${field}',this)">${icon(s,15)}${label}</button>`).join('')}</div>
    <details ${q.memo||q.tags?.length?'open':''}>
      <summary>${icon('notebook-pen',16)}我的笔记与标签</summary>
      <label class="sr-only" for="tags-${key}">自定义标签</label>
      <input id="tags-${key}" placeholder="标签，用逗号分隔" value="${esc(q.tags?.join('，'))}"
        oninput="updatePersonal(${id},'tags',this)">
      <label class="sr-only" for="memo-${key}">我的解题笔记</label>
      <textarea id="memo-${key}" rows="3" placeholder="记下思路或错因…" oninput="updatePersonal(${id},'memo',this)">${esc(q.memo)}</textarea>
      <small role="status" class="save-state">输入后自动保存</small></details></div>`
}
function markQuestion(id, key, btn) {
  const q=Q[id]
  q[key]=!q[key]
  btn.setAttribute('aria-pressed',String(q[key]))
  save()
  if (db.run && db.run.items[db.run.pos]===id) syncHeadMarks(id)
  if ($('coach')) $('coach').innerHTML=coach(id)
}
function updatePersonal(id,key,field) {
  Q[id][key]=key==='tags' ? splitTags(field.value) : field.value
  field.parentElement.querySelector('.save-state').textContent=save()?'已保存':'未能保存，请导出备份'
}
function answersHTML(q,r,k,locked) {
  return [...displayOptions(r,k)].map((original,j)=>{
    const c=ABC[j], picked=!!r.picks[k]?.includes(original), right=q.answer.includes(original)
    const kind=locked ? right?'good':picked?'bad':'' : picked?'chosen':''
    let tip=''
    if (locked && right) tip=icon('check',16)+(picked?'正确':q.answer.length===1||!r.picks[k]?'正确答案':'漏选')
    else if (locked && picked) tip=icon('x',16)+'误选'
    const excluded=!locked&&r.eliminated?.[k]?.includes(original)
    return `<button class="option ${kind}${excluded?' excluded':''}" data-letter="${original}" aria-pressed="${picked}" ${locked?'disabled':`onclick="choose('${c}')"`}>
      <b>${c}</b><span class="notes">${rich(q.options[ABC.indexOf(original)])}</span>${tip?`<em>${tip}</em>`:''}${locked?'':`<span class="sr-only exclude-state">${excluded?'已排除，再点还原':''}</span>`}</button>`
  }).join('')
}
function explanation(q,r,k) {
  const attemptId=r.attemptIds?.[k]
  const score=r.scores[k], marked=displayAnswer(r,k,r.picks[k])
  const written=isWritten(q)
  const order=displayOptions(r,k)
  const changedOrder=!written&&order!==ABC.slice(0,q.options.length)
  const result=score==null ? awaitingMark(r,k)?'待自评':'未提交' : (written?'自评':'回答')+(score?'正确':'错误')
  return `<div class="verdict ${score==null?'':score?'good':'bad'}" role="status">
    <b>${icon(score==null?'circle-dashed':score?'circle-check':'circle-x',20)}${result}</b>
    ${written?'':`<span>正确答案 <strong>${displayAnswer(r,k,q.answer)}</strong>　${score==null?'暂选':'已选'} <strong>${marked||'无'}</strong></span>`}</div>
    <div class="row between answer-heading">${r.pos===r.items.length?`<h3>${written&&!q.why?'自评记录':'答案解析'}</h3>`:`<h2>${written&&!q.why?'自评记录':'答案解析'}</h2>`}
      ${durationInfo(db.attempts?.[attemptId])}</div>
    ${changedOrder?`<p class="letter-key">选项已打乱，原题答案为 <b>${esc(q.answer)}</b>。<br>当前 → 原题　${[...order].map((c,i)=>ABC[i]+'→'+c).join('　')}</p>`:''}
    <div class="notes why" data-why="${r.items[k]}">${q.why?rich(q.why):
      `${written?'参考答案见上方，可补充自己的解题过程。':'这道题还没有解析。'}${active(q)?`<button class="link" onclick="supplyExplanation(${r.items[k]})">${icon('pencil',15)}补充解析</button>`:''}`}</div>
    ${window.kwizReader?.links(r.items[k])||''}
    <button class="concept" onclick="showCard(${r.items[k]})">
      ${icon('book-open',18)}<span class="grow">${esc(q.topic)}<small>${esc(q.method||'查看知识笔记')}</small></span>
      <span>知识卡</span>${icon('chevron-right',15)}</button>
    ${score===false?reflection(attemptId):''}`
}
function coach(id) {
  const q=Q[id]
  if (!q || !active(q)) return ''
  const recent=(db.attempts||[]).filter(a=>a.id===id).slice(-5)
  if (q.book && q.ok && (Number(q.stage)||0)>=2)
    return `<p class="callout">已连续答对，错题本仍保留这道题。<button type="button" onclick="applyMark(${id},'book',false)">移出错题本</button></p>`
  const wrongs=recent.filter(a=>!a.ok).length
  if (!q.hard && recent.length>=2 && wrongs>=2)
    return `<p class="callout">最近 ${recent.length} 次错了 ${wrongs} 次。<button type="button" onclick="applyMark(${id},'hard',true)">标为易错</button></p>`
  return ''
}
function applyMark(id,key,on) {
  if (!Q[id] || !active(Q[id])) return
  const btn=$('feedback')?.querySelector('[data-mark="'+key+'"]')
  if (btn && !!Q[id][key]!==on) markQuestion(id,key,btn)
}
function feedbackHTML(r,q,id) {
  const related=relatedItems(r,q)
  return `<section class="panel feedback" id="feedback" tabindex="-1" aria-label="作答反馈">
    ${explanation(q,r,r.pos)}
    <div id="coach">${coach(id)}</div>
    <details class="feedback-more">
      <summary>${icon('notebook-pen',16)}标记、笔记与同类加练${icon('chevron-down',14)}</summary>
      <div class="feedback-more-body">
        ${personalTools(id,'study')}
        ${related.length?`<button class="soft full" onclick="start([${related}],false,3,db.run)">${icon('layers',17)}练同类 · ${related.length} 题</button>`:''}
        ${q.due && !q.retired && !q.archived?`<small class="next-due">${icon('calendar-check-2',15)}下次复习　${dateLabel(q.due)}</small>`:''}
      </div>
    </details></section>`
}
function closeStudyMenu() {
  document.querySelector('.study-more')?.removeAttribute('open')
}
document.addEventListener('click',e=>{
  const menu=document.querySelector('.study-more[open]')
  if (menu && !menu.contains(e.target)) menu.removeAttribute('open')
})
document.addEventListener('keydown',e=>{
  if (e.key==='Escape') closeStudyMenu()
})
function quiz() {
  cancelNext()
  crossing=false
  const r=db.run
  if (!r) return go('首页')
  r.picks ??= []
  r.flags ??= []
  if (r.pos>=r.items.length) return report(r)
  if (r.limit && r.exam && !r.deadline) {
    r.deadline=Date.now()+remaining(r)
    save()
  }
  if (checkDeadline()) return
  if (r.pick) r.picks[r.pos]=r.pick
  r.pick=r.picks[r.pos]||''
  const k=r.pos, id=r.items[k], q=Q[id], answered=r.scores[k]!=null
  const instant=instantChoice(r,q)
  const done=countDone(r), last=k===r.items.length-1
  const written=isWritten(q)
  const tip=answered?'已提交':written?(r.exam?'交卷后自评':r.revealed?.[k]?'请对照答案自评':'查看答案后自评'):
    r.exam?'交卷前可改选':instant?'点选即判分':q.answer.length===1?'确认后判分':'多选，确认后判分'
  const nextText=last ? r.exam?'检查并交卷':done<r.items.length?'继续未答题':'查看结果' : '下一题'
  const action=answered||r.exam ? `<button class="primary" onclick="advance()">${nextText}${icon('arrow-right')}</button>` :
    written ? (r.revealed?.[k] ? selfButtons(k,false) :
      '<button onclick="advance()">跳过</button><button class="primary" onclick="revealAnswer()">查看参考答案</button>') :
    `<button class="${instant?'soft':''}" onclick="advance()">跳过</button>${instant?'':`<button class="primary" id="submitPick" ${r.pick?'':'disabled'} onclick="submitPick()">确认答案${icon('check')}</button>`}`
  app.innerHTML=`<div class="study">
    <div class="row study-head" aria-label="${runType(r)}" role="group">
      <button class="quiet exit" onclick="exitStudy()" aria-label="保存退出" title="保存退出">${icon('chevron-left',24)}<span class="exit-label">保存退出</span></button>
      <span class="position" aria-label="第 ${k+1} 题，共 ${r.items.length} 题"><b>${k+1}</b><span class="slash" aria-hidden="true">/</span><small>${r.items.length}</small></span>
      <div class="head-tools">
        ${r.limit?`<div class="timer limited" title="剩余时间">${icon('timer',17)}<span id="elapsed">${clockText(r)}</span></div>`:''}
        <button class="quiet icon-button head-icon head-star" data-head-mark="star" aria-pressed="${!!q.star}" aria-label="${q.star?'取消收藏':'收藏'}" title="${q.star?'已收藏，点击取消':'收藏'}" onclick="toggleHeadMark('star')" ${q.retired?'disabled':''}>${icon('star',22)}</button>
        <button class="quiet icon-button head-icon head-book" data-head-mark="book" aria-pressed="${!!q.book}" aria-label="${q.book?'移出错题本':'加入错题本'}" title="${q.book?'已在错题本，点击移出':'加入错题本'}" onclick="toggleHeadMark('book')" ${q.retired?'disabled':''}>${icon('book-marked',22)}</button>
        <button class="quiet icon-button head-icon head-flag" data-flag-toggle aria-pressed="${!!r.flags[k]}" aria-label="${r.flags[k]?'取消存疑':'标记存疑'}" title="${r.flags[k]?'已存疑，点击取消':'存疑'}" onclick="toggleFlag()">${icon('bookmark',22)}</button>
        <button class="quiet icon-button head-icon head-sheet" aria-label="答题卡" title="答题卡" onclick="showSheet()">${sheetGlyph}</button>
        <details class="study-more">
          <summary class="quiet icon-button head-icon" aria-label="更多：计时、显示设置、${r.exam?'交卷':'结束练习'}" title="更多">${icon('ellipsis',22)}${r.flags[k]?'<i class="flag-dot" aria-hidden="true"></i>':''}</summary>
          <div class="study-menu">
            ${r.limit?'':`<div class="study-menu-time">${icon('clock-3',17)}<span>本组用时</span><span id="elapsed">${clockText(r)}</span></div>`}
            <button class="flag menu-flag" id="flag" data-flag-toggle aria-pressed="${!!r.flags[k]}" onclick="toggleFlag()">${icon('bookmark',17)}${r.flags[k]?'已存疑':'存疑'}</button>
            <button onclick="practiceSettings()">${icon('settings-2',17)}答题设置</button>
            <button onclick="closeStudyMenu();appearance()">${icon('type',17)}显示设置</button>
            ${cloudEnabled?`<div class="study-menu-time">${icon('cloud-upload',17)}<span data-cloud>${esc(window.cloudMessage||'正在同步…')}</span></div>`:''}
            <button class="finish" onclick="closeStudyMenu();finish()">${icon('check-check',17)}${r.exam?'交卷':'结束练习'}</button>
          </div>
        </details>
      </div>
    </div>
    ${cloudEnabled?'<div id="syncHint" role="status" hidden></div>':''}
    <progress id="studyProgress" aria-label="练习进度" value="${done}" max="${r.items.length}"></progress>
    <div class="study-layout"><div class="workbench">
      <section class="panel question-box">

        <p class="study-kicker"><span class="type-chip">${questionType(q)}</span><span class="kicker-bank">${esc(q.bank)}</span>${r.exam?'<span class="exam-label">模拟考试</span>':''}</p>
        <h1 class="notes">${rich(q.title)}</h1>${questionImage(q)}
        <div class="answer-mode">
          <span id="pickHint" role="status" data-tip="${tip}">${tip}</span>
          ${written||answered?'':`<button id="crossButton" class="quiet" aria-pressed="false" onclick="setCrossing(!crossing)">${icon('eraser',16)}排除选项</button>`}
        </div>
        ${written?writtenBody(q,r,k):`<div class="options">${answersHTML(q,r,k,answered)}</div>`}
      </section>
      ${answered?`<div class="study-side">${feedbackHTML(r,q,id)}</div>`:''}
      <div class="actions row">
        <button class="previous" onclick="jump(${k-1})" ${k?'':'disabled'}>${icon('chevron-left',18)}上一题</button>
        ${action}
      </div>
    </div><aside class="study-rail" aria-label="答题导航"></aside></div></div>`
  renderRail()
  window.showCloudStatus?.()
  startClock(r)
}
document.addEventListener('keydown',e=>{
  if (page!=='练习' || document.querySelector('dialog[open]') || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
      e.target.closest('input,textarea,select,[contenteditable]')) return
  const r=db.run, q=Q[r.items[r.pos]]
  if (!q) return
  const c=/^[1-8]$/.test(e.key)?ABC[e.key-1]:e.key.toUpperCase()
  if (/^[A-H]$/.test(c) && ABC.indexOf(c)<q.options.length) choose(c)
  else if (e.key==='ArrowLeft') jump(r.pos-1)
  else if (e.key==='ArrowRight') jump(r.pos+1)
  else if (e.key==='F2') toggleFlag()
  else if (e.key==='F3') setCrossing(!crossing)
  else if (e.key==='Escape' && crossing) setCrossing(false)
  else if (e.key==='Enter' && !e.target.closest('button:not(.option),summary,a')) {
    if (crossing) setCrossing(false)
    else if (r.exam || r.scores[r.pos]!=null) advance()
    else if (isWritten(q)) return
    else submitPick()
  } else return
  e.preventDefault()
})
