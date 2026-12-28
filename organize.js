const libraryTags = () => [...new Set(Q.filter(active).flatMap(q=>q.tags||[]))]
const splitTags = text => [...new Set(text.split(/[,，]/).map(s=>s.trim()).filter(Boolean))]

function tagPicker(tags,selectedTags=[]) {
  return `<div class="row tag-picker">${tags.map((tag,i)=>`<button type="button" data-tag="${i}"
    aria-pressed="${selectedTags.includes(tag)}">${esc(tag)}</button>`).join('')}</div>`
}
function wireTags(tags,onChange) {
  for (const btn of modal.querySelectorAll('[data-tag]')) btn.onclick=()=>{
    const pressed=btn.getAttribute('aria-pressed')!=='true'
    btn.setAttribute('aria-pressed',String(pressed))
    onChange(tags[btn.dataset.tag],pressed)
  }
}
function filterTags() {
  const tags=[...new Set([...tagFilter,...libraryTags()])]
  const selectedTags=new Set(tagFilter)
  openModal('标签筛选',`<p class="muted">和当前题库、题型、状态等条件一起生效。</p>
    <label>匹配方式<select id="tagMatch"><option value="any">包含任一标签</option>
      <option value="all" ${requireAllTags?'selected':''}>包含全部标签</option></select></label>
    ${tagPicker(tags,tagFilter)}
    <div class="row dialog-actions"><small role="status" class="grow" id="tagCount"></small>
      <button id="clearTags">清空标签</button><button class="primary" id="applyTags">应用筛选</button></div>`,'tag-editor')
  const countMatches=()=>{
    const data={...currentCriteria(),tags:[...selectedTags],allTags:$('tagMatch').value==='all'}
    $('tagCount').textContent='匹配 '+matchingIds(data).length+' 题'
  }
  wireTags(tags,(tag,on)=>{
    if (on) selectedTags.add(tag)
    else selectedTags.delete(tag)
    countMatches()
  })
  $('tagMatch').onchange=countMatches
  $('clearTags').onclick=()=>{
    selectedTags.clear()
    modal.querySelectorAll('[data-tag]').forEach(btn=>btn.setAttribute('aria-pressed','false'))
    countMatches()
  }
  $('applyTags').onclick=()=>{
    tagFilter=[...selectedTags]
    requireAllTags=$('tagMatch').value==='all'
    listIndex=0
    modal.close()
    manager()
  }
  countMatches()
}
function batchMarks() {
  const items=selected()
  if (!items.length) return
  const tags=libraryTags()
  const toggle=(key,title)=>`<label>${title}<select name="${key}">
    <option value="">保持不变</option><option value="yes">全部标记</option><option value="no">取消标记</option></select></label>`
  openModal('批量标记',`<form id="markForm">
    <p>修改已选的 <b>${items.length}</b> 道题，其他题目不受影响。</p>
    <div class="input-pair">${toggle('hard','易错')}${toggle('star','收藏')}</div>
    <label>自定义标签<select name="operation"><option value="add">添加标签</option><option value="remove">移除标签</option></select></label>
    <label class="sr-only" for="batchTags">要处理的标签</label>
    <input id="batchTags" name="tags" placeholder="输入标签，用逗号分隔">
    ${tags.length?tagPicker(tags):''}
    <p id="markProblem" class="error-text" role="alert"></p>
    <div class="row end dialog-actions"><button type="button" onclick="modal.close()">取消</button>
    <button class="primary">应用到 ${items.length} 题</button></div></form>`,'tag-editor')
  const field=$('batchTags')
  wireTags(tags,(tag,on)=>{
    const names=new Set(splitTags(field.value))
    if (on) names.add(tag)
    else names.delete(tag)
    field.value=[...names].join('，')
  })
  field.oninput=()=>{
    const names=new Set(splitTags(field.value))
    for (const btn of modal.querySelectorAll('[data-tag]')) btn.setAttribute('aria-pressed',String(names.has(tags[btn.dataset.tag])))
  }
  $('markForm').onsubmit=async e=>{
    e.preventDefault()
    const data=new FormData(e.target)
    const labels=splitTags(field.value)
    if (!data.get('hard') && !data.get('star') && !labels.length) {
      $('markProblem').textContent='请选择易错、收藏或填写标签。'
      return
    }
    const next=Q.slice()
    for (const id of items) {
      const q=next[id]={...Q[id]}
      for (const key of ['hard','star']) if (data.get(key)) q[key]=data.get(key)==='yes'
      if (labels.length) q.tags=data.get('operation')==='remove' ?
        (q.tags||[]).filter(tag=>!labels.includes(tag)) : [...new Set([...(q.tags||[]),...labels])]
    }
    const submit=e.target.querySelector('button.primary')
    submit.disabled=true
    if (!await replaceQuestions(next)) {
      submit.disabled=false
      $('markProblem').textContent='未写入更改。请检查本地存储空间或其他页面的更新。'
      return
    }
    modal.close()
    selectedIds.clear()
    manager()
    notify('已更新 '+items.length+' 道题的标记')
  }
}
function exportSelection() {
  const chosen=selected()
  const items=chosen.length?chosen:filteredIds
  if (!items.length) { notify('当前没有可导出的题目'); return }
  const missing=items.filter(i=>Q[i].missingImage).length
  openModal('导出题目',`<p>将${chosen.length?'勾选的':'当前筛选匹配的全部'} <b>${items.length}</b> 道题另存为 JSON，可在「导入题库」中追加。</p>
    <p class="muted">包含题库、知识点、考法、题干、题图、选项、答案和解析。不会附带笔记、知识卡、标签、个人标记、作答历史或复习进度。</p>
    ${missing?`<p class="callout">${missing} 道题缺少题图，文件只包含能读取的内容。</p>`:''}
    <div class="row end dialog-actions"><button onclick="modal.close()">取消</button>
      <button class="primary" id="exportOnly">${icon('download',16)}下载 ${items.length} 道题</button></div>`)
  $('exportOnly').onclick=()=>{
    // Whitelist portable learning material. Never spread a full record into a shared question file.
    const questions=items.map(i=>{
      const {bank,topic,method,title,image,options,answer,reference,why}=Q[i]
      return {bank,topic,method,type:questionType(Q[i]),title,image,options,answer,reference,why}
    })
    downloadJSON(JSON.stringify(questions,null,2),'Kwiz-题目-'+questions.length)
    modal.close()
  }
}
