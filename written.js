// Written responses use separate storage from objective (letter) picks.
const writtenTypes=['简答题','计算题']
const isWritten=q=>writtenTypes.includes(q?.type)
const writtenReady=(r,k)=>!!(r.responses?.[k]?.trim() || r.paper?.[k])
const awaitingMark=(r,k)=>isWritten(Q[r.items[k]]) && r.scores[k]==null && !!r.revealed?.[k]

function writtenBody(q,r,k) {
  if (r.revealed?.[k] || r.scores[k]!=null || r.pos===r.items.length) {
    const heading=r.pos===r.items.length?'h3':'h2'
    return `<div class="response"><${heading}>我的作答</${heading}><div class="notes">${rich(r.responses?.[k]?.trim() || (r.paper?.[k]?'已在纸上作答':'未填写'))}</div>
      <${heading}>参考答案</${heading}><div class="notes">${rich(q.reference)}</div></div>`
  }
  return `<label class="response-area">${q.type==='计算题'?'计算过程与答案':'我的作答'}
      <textarea id="response" rows="6" placeholder="可以在这里写思路，也可以在纸上作答" oninput="saveResponse(this)">${esc(r.responses?.[k])}</textarea></label>
      <div class="row between"><label class="row"><input type="checkbox" ${r.paper?.[k]?'checked':''} onchange="saveResponse(this)">已在纸上作答</label>
        <small id="responseStatus" role="status">输入后自动保存</small></div>`
}
function saveResponse(field) {
  if (checkDeadline()) return
  const r=db.run,k=r.pos
  const hadAnswer=writtenReady(r,k)
  if (field.type==='checkbox') {
    r.paper ??= []
    r.paper[k]=field.checked
  } else {
    r.responses ??= []
    r.responses[k]=field.value
  }
  const ok=field.type==='checkbox'?save():keepResponse(r,k)
  $('responseStatus').textContent=ok?'草稿已保存':'未能保存，请导出备份'
  if (hadAnswer!==writtenReady(r,k)) refreshSheet(r)
}
function revealAnswer() {
  const r=db.run
  if (r.exam || r.pos>=r.items.length || !isWritten(Q[r.items[r.pos]])) return
  recordTime()
  r.revealed ??= []
  r.revealed[r.pos]=true
  save()
  quiz()
  app.querySelector('.response').scrollIntoView({block:'nearest'})
}
function selfButtons(k,inReport) {
  return `<button class="grade-no" onclick="markWritten(${k},false,${inReport})">${icon('x',16)}自评答错</button>
    <button class="grade-yes" onclick="markWritten(${k},true,${inReport})">${icon('check',16)}自评答对</button>`
}
function markWritten(k,correct,inReport) {
  const r=inReport?reviewing.r:db.run
  if (!r || !awaitingMark(r,k)) return
  grade(r,k,correct)
  if (!inReport) {
    save()
    showFeedback()
    return
  }
  const {historical,category,index}=reviewing
  // After a refresh, the active result and the stored report are separate JSON objects.
  const record=db.reports?.find(row=>row.no===r.no)
  for (const copy of [record,db.run,...(db.suspended||[])]) {
    if (!r.no || copy?.no!==r.no || copy.pos!==copy.items.length) continue
    copy.scores[k]=correct
    copy.attemptIds ??= []
    copy.attemptIds[k]=r.attemptIds[k]
  }
  if (r.no && r.no<=db.history.length) db.history[db.history.length-r.no]=summaryText(r)
  save()
  const y=scrollY
  report(r,historical)
  if (r.items.some((id,k)=>matchResult(r,k,category))) reviewList(category,index)
  scrollTo(0,y)
  notify(correct?'已记录自评答对':'已记录自评答错，已加入错题本')
}
function tally(r,questions=Q) {
  const result={right:0,wrong:0,selfRight:0,selfWrong:0,pending:0,left:0}
  r.items.forEach((id,k)=>{
    if (r.scores[k]==null) result[awaitingMark(r,k)?'pending':'left']++
    else if (isWritten(questions[id])) result[r.scores[k]?'selfRight':'selfWrong']++
    else result[r.scores[k]?'right':'wrong']++
  })
  result.auto=result.right+result.wrong
  result.self=result.selfRight+result.selfWrong
  return result
}
function summaryText(r,questions=Q) {
  const t=tally(r,questions)
  return [dateTime(r.at),runType(r),t.auto?'客观题答对 '+t.right+' / '+t.auto:'',
    t.self?'自评答对 '+t.selfRight+' / '+t.self:'',t.pending?'待自评 '+t.pending:'',t.left?'未提交 '+t.left:''].filter(Boolean).join('　')
}
