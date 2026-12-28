// Input behaviour belongs to this device. Question marks and eliminated options travel with the run.
const studyPreferences={confirm:false,autoNext:0}
try{
  const saved=JSON.parse(localStorage.getItem('kwiz-study-options'))
  studyPreferences.confirm=saved?.confirm===true
  if([0,1500,3000,5000].includes(saved?.autoNext))studyPreferences.autoNext=saved.autoNext
}catch{}
const instantChoice=(r,q)=>!r.exam&&q.answer.length===1&&!studyPreferences.confirm
function practiceSettings(){
  cancelNext()
  closeStudyMenu()
  openModal('答题设置',`<form class="study-form" id="studyPreferences">
    <label class="row"><input name="confirm" type="checkbox" ${studyPreferences.confirm?'checked':''}>单选、判断题先选后确认</label>
    <p>开启后可以改选，再点「确认答案」判分。多选题始终需要确认。</p>
    <label>答对后自动下一题<select name="autoNext">
      ${[0,1500,3000,5000].map(n=>`<option value="${n}" ${n===studyPreferences.autoNext?'selected':''}>${n?n/1000+' 秒后':'关闭'}</option>`).join('')}
    </select></label>
    <p>只用于普通客观题练习。答错、存疑或到达最后一题时停留，操作或滚动页面也会取消跳转。</p>
    <details><summary>键盘快捷键</summary>
      <p>数字 1–8 或 A–H 选项，回车提交或继续。左右方向键切题，F2 标记存疑，F3 切换排除模式。</p>
    </details>
    <button class="primary">保存设置</button>
  </form>`)
  $('studyPreferences').onsubmit=e=>{
    e.preventDefault()
    const fields=e.currentTarget.elements
    studyPreferences.confirm=fields.confirm.checked
    studyPreferences.autoNext=Number(fields.autoNext.value)
    let message='本机答题设置已保存'
    try{localStorage.setItem('kwiz-study-options',JSON.stringify(studyPreferences))}
    catch{message='已应用，关闭页面后设置可能丢失'}
    modal.close()
    if(page==='练习'&&db.run?.pos<db.run?.items.length)quiz()
    notify(message)
  }
}

let autoNextTimer
function cancelNext(){
  clearTimeout(autoNextTimer)
  $('autoNext')?.remove()
}
function nextOnCorrect(r){
  const k=r.pos, ms=studyPreferences.autoNext
  if(!ms||r.exam||!r.scores[k]||r.flags[k]||isWritten(Q[r.items[k]])||
      k+1>=r.items.length||r.scores[k+1]!=null||unsaved||stale||document.hidden)return
  const actions=app.querySelector('.actions')
  if(!actions)return
  actions.insertAdjacentHTML('afterbegin',`<button id="autoNext" onclick="cancelNext()" style="--delay:${ms}ms">
    ${icon('pause',14)}${ms/1000} 秒后下一题 · 点击停留</button>`)
  autoNextTimer=setTimeout(()=>{
    cancelNext()
    if(page==='练习'&&db.run===r&&r.pos===k&&!document.hidden&&!modal.open&&!stale&&!unsaved)jump(k+1)
  },ms)
}
for(const name of ['pointerdown','keydown','wheel','touchmove','visibilitychange']){
  document.addEventListener(name,e=>{if($('autoNext')&&!e.target.closest?.('#autoNext'))cancelNext()},{passive:true,capture:true})
}
let crossing=false
function setCrossing(on){
  const r=db.run
  if(!$('crossButton')||!r||r.scores[r.pos]!=null||checkDeadline())return
  crossing=on
  $('crossButton').setAttribute('aria-pressed',String(on))
  $('crossButton').innerHTML=icon('eraser',16)+(on?'完成排除':'排除选项')
  $('pickHint').textContent=on?'点选划去或还原，不会提交':$('pickHint').dataset.tip
  app.querySelector('.options')?.classList.toggle('crossing',on)
}
function crossOption(r,k,original){
  if(r.picks[k]?.includes(original)){notify('请先取消选中，再排除该项');return}
  r.eliminated??=[]
  const before=r.eliminated[k]||'', on=!before.includes(original)
  r.eliminated[k]=on?[...before,original].sort().join(''):before.replace(original,'')
  const btn=app.querySelector(`.option[data-letter="${original}"]`)
  btn.classList.toggle('excluded',on)
  btn.querySelector('.exclude-state').textContent=on?'已排除，再点还原':''
  save()
}
function sheetContent(r,part,filterBy='all'){
  const done=countDone(r), pending=[], unanswered=[], flagged=[], wrong=[]
  const positions=r.items.map((id,k)=>{
    if(r.flags?.[k])flagged.push(k)
    if(!r.exam&&awaitingMark(r,k))pending.push(k)
    else if(!submitted(r,k))unanswered.push(k)
    if(!r.exam&&r.scores[k]===false)wrong.push(k)
    return k
  })
  const tabs=[['all','全部',positions],['open','未答',unanswered],['flag','存疑',flagged]]
  if(wrong.length)tabs.push(['wrong','答错',wrong])
  if(pending.length)tabs.push(['pending','待自评',pending])
  const current=tabs.find(([key,,list])=>key===filterBy&&list.length)||tabs[0]
  const list=current[2], pages=Math.ceil(list.length/sheetSize)
  part=Math.max(0,Math.min(pages-1,part??Math.floor(list.indexOf(r.pos)/sheetSize)))
  const start=part*sheetSize
  return `<div class="sheet-summary row between"><b>已${r.exam?'答':'提交'} ${done} / ${r.items.length}</b>
    ${unanswered.length?`<button class="link" onclick="jump(${unanswered.find(k=>k>r.pos)??unanswered[0]})">下一道未答${icon('arrow-right',15)}</button>`:''}</div>
    ${meter(done,r.items.length,'本组进度')}
    <div class="sheet-tabs" role="group" aria-label="按作答状态筛选">${tabs.map(([key,label,items])=>
      `<button data-sheet-filter="${key}" aria-pressed="${key===current[0]}" ${items.length?'':'disabled'} onclick="filterSheet(this)">${label} ${items.length}</button>`).join('')}</div>
    ${pages>1?`<form class="sheet-controls" onsubmit="event.preventDefault();jump(Number(this.elements.position.value)-1)">
      <select aria-label="答题卡题号范围" onchange="changeSheetPart(this)">
        ${Array.from({length:pages},(_,p)=>`<option value="${p}" ${p===part?'selected':''}>${1+list[p*sheetSize]} – ${1+list[Math.min((p+1)*sheetSize,list.length)-1]}</option>`).join('')}
      </select>
      <input type="number" name="position" aria-label="跳转题号" min="1" max="${r.items.length}" required placeholder="题号" inputmode="numeric">
      <button>跳转</button>
    </form>`:''}
    <div class="numbers">${list.slice(start,start+sheetSize).map(k=>{
      const score=r.exam?null:r.scores[k]
      const picked=r.picks[k] || writtenReady(r,k) || awaitingMark(r,k)
      const kind=score===true?'good':score===false?'bad':picked?'chosen':''
      const label=score===true?'正确':score===false?'错误':awaitingMark(r,k)?'待自评':picked?(r.exam?'已作答':'暂选未提交'):'未答'
      return `<button class="${kind} ${r.flags[k]?'marked':''}" onclick="jump(${k})"
        aria-label="第 ${k+1} 题，${label}${r.flags[k]?'，存疑':''}" ${k===r.pos?'aria-current="step"':''}>
        ${k+1}${score!=null?icon(score?'check':'x',11):''}</button>`
    }).join('')}</div>
    <div class="legend"><span>未答</span><span class="picked">${r.exam?'已答':'已选或草稿'}</span>
      ${r.exam?'':'<span class="correct">正确</span><span class="incorrect">错误</span>'}<span class="suspect">存疑</span></div>`
}
function sheetFilter(root){return root.querySelector('[data-sheet-filter][aria-pressed=true]')?.dataset.sheetFilter}
function filterSheet(button){
  const root=button.closest('.sheet-content'), key=button.dataset.sheetFilter
  root.innerHTML=sheetContent(db.run,0,key)
  root.querySelector('[aria-pressed=true]').focus({preventScroll:true})
}
function changeSheetPart(select){
  const root=select.closest('.sheet-content')
  root.innerHTML=sheetContent(db.run,Number(select.value),sheetFilter(root))
  root.querySelector('select').focus({preventScroll:true})
}
function showSheet(){
  cancelNext()
  openModal('答题卡',`<div class="sheet-content">${sheetContent(db.run)}</div>
    <div class="row end dialog-actions"><button onclick="modal.close()">返回答题</button>
    <button class="primary" onclick="finish()">${db.run.exam?'检查并交卷':'结束练习'}</button></div>`,'sheet-modal')
  centerNumber(modal)
}
function centerNumber(root){
  const btn=root.querySelector('[aria-current="step"]')
  if(btn)btn.parentElement.scrollTop=btn.offsetTop-btn.parentElement.clientHeight/2
}
function refreshSheet(r){
  $('studyProgress').value=countDone(r)
  if($('sheetBody')){
    const root=$('sheetBody')
    root.innerHTML=sheetContent(r,undefined,sheetFilter(root))
    centerNumber(root)
  }
}

const wideStudy=matchMedia(tabletMode?'(min-width:760px) and (min-height:520px)':'(min-width:1024px)')
function renderRail(){
  const rail=app.querySelector('.study-rail')
  if(!rail)return
  if(!wideStudy.matches){rail.replaceChildren();return}
  const r=db.run
  rail.innerHTML=`<section class="panel sheet">
    <h2>${icon('grid-3x3')}答题卡</h2>
    <div class="sheet-content" id="sheetBody">${sheetContent(r)}</div>
    <button class="soft full" onclick="finish()">${icon('check-check')}${r.exam?'检查并交卷':'检查本组'}</button>
  </section>
  <div class="shortcuts-hint">${icon('keyboard',17)}<span>数字或 A–H 选项，回车提交或继续<br>← → 切题，F2 存疑，F3 排除</span></div>`
  centerNumber($('sheetBody'))
}
wideStudy.addEventListener('change',renderRail)
