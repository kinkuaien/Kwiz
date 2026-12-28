// An attempt index stays stable across retries, reports and later self-grading.
const reasonLabels=['知识点不熟','审题遗漏','思路偏差','计算失误','其他']
const durationInfo=a=>a?.duration==null?'':`<small class="spent">${icon('timer',14)}作答用时 ${timeLabel(a.duration)}</small>`
const reasonTitle=a=>a.reason?'本次错因 · '+a.reason:a.reflection?'已记录本次错因':'记录本次错因'
function reflection(index) {
  const a=db.attempts?.[index]
  if (!a || a.ok) return ''
  return `<div class="reason-box" data-index="${index}">
    <button class="link reason-toggle" aria-expanded="false" onclick="toggleReason(this)">
      ${icon('sticky-note',16)}<span>${esc(reasonTitle(a))}</span>${icon('chevron-down',14)}</button>
    <div hidden><div class="row">${reasonLabels.map((label,i)=>`<button class="reason" aria-pressed="${label===a.reason}"
      onclick="setReason(this,${i})">${label}</button>`).join('')}</div>
      <textarea aria-label="补充本次错因" rows="2" placeholder="这次错在哪里？下次怎么检查？" oninput="setReason(this)">${esc(a.reflection)}</textarea>
      <small role="status">只记录这次作答，输入后自动保存</small>
    </div></div>`
}
function toggleReason(btn) {
  const area=btn.nextElementSibling
  area.hidden=!area.hidden
  btn.setAttribute('aria-expanded',String(!area.hidden))
}
function setReason(field,reasonIndex) {
  const box=field.closest('.reason-box'), a=db.attempts[Number(box.dataset.index)]
  if (a.ok) return
  const wasTyped=!!a.reflection?.trim()
  if (reasonIndex==null) a.reflection=field.value
  else {
    const name=reasonLabels[reasonIndex]
    a.reason=a.reason===name?'':name
    box.querySelectorAll('.reason').forEach((btn,i)=>btn.setAttribute('aria-pressed',String(a.reason===reasonLabels[i])))
  }
  box.querySelector('.reason-toggle span').textContent=reasonTitle(a)
  box.querySelector('small').textContent=save()?'本次错因已保存':'未能保存，请导出备份'
  if ($('reasonStats') && (reasonIndex!=null || wasTyped!==!!a.reflection?.trim())) $('reasonStats').innerHTML=reasonStats()
}
let reasonGroups=[]
function reasonStats() {
  const grouped=new Map()
  for (const a of db.attempts||[]) {
    if (a.ok || !active(Q[a.id]) || !(a.reason||a.reflection?.trim())) continue
    const label=a.reason||'其他'
    if (!grouped.has(label)) grouped.set(label,{label,items:new Set(),total:0})
    const group=grouped.get(label)
    group.total++
    group.items.add(a.id)
  }
  reasonGroups=[...grouped.values()].sort((a,b)=>b.total-a.total)
  if (!reasonGroups.length) return ''
  return `<div class="section-head"><h2>按错因重练</h2></div>
    <section class="panel"><small>统计在用题目的已记错因。同一错因下，重复答错的题只练一次。</small>
    ${reasonGroups.map(({label,items,total},i)=>`<div class="row line">
      <div class="grow"><b>${esc(label)}</b> <small>${total} 次</small></div>
      <button class="soft" aria-label="重练 ${items.size} 题 · ${esc(label)}"
        onclick="start([...reasonGroups[${i}].items])">重练 ${items.size} 题${icon('arrow-right',16)}</button></div>`).join('')}</section>`
}
function supplyExplanation(id) {
  const q=Q[id]
  if (!active(q) || q.why) return
  openModal('补充解析',`<form id="explainForm">
    <label>答案解析<textarea required autofocus rows="5" id="newExplanation" placeholder="写下解题过程，支持 $…$ 公式"></textarea></label>
    <p class="muted">保存到题目中，导出题目时会一并包含。私人的思路请写在「我的笔记与标签」。</p>
    <div class="notes" id="explainPreview"></div><p class="error-text" role="alert" id="whyIssue"></p>
    <div class="row end dialog-actions"><button type="button" onclick="closeDialog()">取消</button>
      <button class="primary">保存解析</button></div>
    <div class="callout" data-guard hidden>还没有保存解析。
      <button type="button" onclick="this.parentNode.hidden=true;$('newExplanation').focus()">继续编辑</button>
      <button type="button" onclick="modal.close()">放弃修改</button></div></form>`)
  const form=$('explainForm'), field=$('newExplanation')
  field.oninput=()=>{
    form.dataset.changed=field.value.trim()?'1':'0'
    form.querySelector('[data-guard]').hidden=true
    $('explainPreview').innerHTML=rich(field.value.trim())
    $('whyIssue').textContent=''
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    const why=field.value.trim()
    if (!why) { $('whyIssue').textContent='请填写解析。'; return }
    const next=Q.slice()
    next[id]={...q,why}
    recordTime()
    if (!await replaceQuestions(next)) {
      $('whyIssue').textContent='未保存，请检查浏览器存储。'
      return
    }
    modal.close()
    for (const item of app.querySelectorAll('[data-why="'+id+'"]')) item.innerHTML=rich(why)
    notify('已补充解析，作答记录保持不变')
  }
}
