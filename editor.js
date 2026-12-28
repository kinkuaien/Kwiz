const cleanText = v => typeof v==='string' ? v.trim() : ''
const answerLetters = v => cleanText(v).toUpperCase().replace(/[，,、\s]/g,'')
const questionKey = q => JSON.stringify([q.bank,q.title,...q.options].map(v=>cleanText(v).replace(/\s+/g,' ')))
function cleanQuestion(raw) {
  const q=raw || {}
  const options=Array.isArray(q.options)?Array.from(q.options,cleanText):[]
  const answer=[...new Set(answerLetters(q.answer))].sort().join('')
  const row={bank:cleanText(q.bank),topic:cleanText(q.topic),title:cleanText(q.title),options,answer,
    why:cleanText(q.why),note:cleanText(q.note)}
  if (cleanText(q.method)) row.method=cleanText(q.method)
  const type=cleanText(q.type).replace(/^(简答|计算)$/,'$1题')
  if (writtenTypes.includes(type)) {
    row.type=type
    row.options=[]
    row.answer=''
    row.reference=cleanText(q.reference || q.answer)
  }
  if (isImage(q.image)) row.image=q.image
  return row
}
function problems(q) {
  const errors=[]
  if (!q.bank) errors.push('缺少题库名称')
  if (!q.topic) errors.push('缺少知识点')
  if (!q.title) errors.push('缺少题干')
  if (isWritten(q)) {
    if (!q.reference) errors.push('缺少参考答案')
    return errors
  }
  if (q.options.length<2 || q.options.length>8) errors.push('需要 2 至 8 个选项')
  else if (q.options.includes('')) errors.push('选项 '+ABC[q.options.indexOf('')]+' 为空')
  if (!q.answer) errors.push('缺少答案')
  else if ([...q.answer].some(c=>!ABC.slice(0,q.options.length).includes(c))) errors.push('答案未指向有效选项')
  return errors
}
function editor(i, importIndex, review=null) {
  const staging=importIndex!=null
  const entry=staging?importState.rows[importIndex]:null
  const q=entry ? {...entry.q,...entry.original} : review?.q || Q[i] || {bank,topic:topicFilter,options:[]}
  const title=review?'校对题目':staging ? '校对'+entry.label : Q[i]?'编辑题目':'新建题目'
  let imageData=q.image||'', imageTicket=0
  returnY=scrollY
  draftDirty=false
  app.innerHTML=`<form id="editForm" class="narrow">
    <div class="row between page-head"><h1>${esc(title)}</h1><button type="button" class="quiet" id="closeEditor">取消</button></div>
    ${review?window.kwizProof.preview(review):window.kwizReader?.links(i)||''}
    ${entry?.reason ? `<p class="callout">${esc(entry.reason)}</p>`:''}
    ${q.options.length>8?`<div class="callout">一题最多支持 8 个选项。请将以下内容合并或改写到 A 至 H。
      <div class="notes">${esc(q.options.slice(8).join('\n'))}</div>
      <label class="row"><input type="checkbox" required>已处理超出的选项，同意只保存 A 至 H</label></div>`:''}
    <section class="panel edit-fields">
      <div class="input-pair">
        <label>题库<input name="bank" required list="bankList" placeholder="如 遗传学" value="${esc(q.bank)}"></label>
        <datalist id="bankList">${set(banks())}</datalist>
        <label>知识点<input name="topic" required list="topicList" value="${esc(q.topic)}" placeholder="如 三点测交"></label>
        <datalist id="topicList">${set([...new Set(Q.filter(active).map(a=>a.topic))])}</datalist>
      </div>
      <div class="input-pair classification">
        <label>题型<select name="type" id="itemType">
          <option value="">选择或判断题</option>${set(writtenTypes,q.type)}</select></label>
        <label>考法 <small>选填</small><input name="method" list="methods" placeholder="如 判断中间基因" value="${esc(q.method)}"></label>
        <datalist id="methods">${set([...new Set(Q.filter(active).map(a=>a.method).filter(Boolean))])}</datalist>
      </div>
      <label>题干<textarea name="title" required rows="3" placeholder="输入题目，可用 $…$ 包裹公式">${esc(q.title)}</textarea></label>
      <div class="row image-tools">
        <label class="file-label button">${icon('image-plus',16)}添加题图<input type="file" id="pickImage" accept="image/png,image/jpeg,image/webp"></label>
        <button type="button" id="removeImage" ${imageData?'':'hidden'}>移除题图</button><small>PNG、JPG 或 WebP，单图最多 1 MB</small>
      </div><div id="imagePreview">${questionImage(q)}</div><div id="imageProblem" role="alert"></div>
      <div id="objectiveFields" ${isWritten(q)?'hidden':''}>
      <div class="row between answer-title"><h2>选项与答案</h2><button type="button" id="trueFalse" class="link">填入判断题选项</button></div>
      <p class="muted">依次填写，勾选所有正确答案。勾选两项及以上即为多选。</p>
      <div id="choices">${[...ABC].map((c,k)=>`<div class="row" ${k>=Math.max(4,q.options.length)?'hidden':''}>
        <label><input type="checkbox" aria-label="正确答案 ${c}" name="key" value="${c}" ${k<q.options.length && q.answer?.includes(c)?'checked':''}>${c}</label>
        <textarea class="grow" aria-label="选项 ${c}" name="option" rows="1" placeholder="选项 ${c}">${esc(q.options[k])}</textarea></div>`).join('')}</div>
      <button type="button" id="moreChoice" ${q.options.length>=8?'hidden':''}>${icon('plus',16)}增加选项</button>
      </div>
      <label id="referenceField" ${isWritten(q)?'':'hidden'}>参考答案
        <textarea name="reference" rows="4" placeholder="填写答案要点，供作答后自评">${esc(q.reference)}</textarea></label>
      <label>解析<textarea name="why" rows="3" placeholder="可选，支持多行和公式">${esc(q.why)}</textarea></label>
      ${staging?`<label>知识笔记<textarea name="note" rows="2">${esc(q.note)}</textarea></label>`:''}
      <details id="livePreview"><summary>${icon('eye',16)}预览题目与公式</summary><div id="previewBox"></div></details>
    </section>
    ${review?'<label class="row proof-confirm"><input type="checkbox" required id="proofConfirm">我已对照原书确认题干、选项和答案</label>':''}
    <div class="form-actions"><p role="alert" id="problem"></p><div class="row end">
      <button type="button" id="cancelEditor">取消</button><button class="primary" id="saveItem">${icon('check',17)}${review?'确认入库':staging?'保存并返回预览':'保存题目'}</button>
    </div></div></form>`
  scrollTo(0,0)
  const form=$('editForm')
  function fields() {
    const data=new FormData(form)
    const options=data.getAll('option').map(cleanText)
    while (options.length && !options.at(-1)) options.pop()
    return cleanQuestion({bank:data.get('bank'),topic:data.get('topic'),method:data.get('method'),title:data.get('title'),options,
      type:data.get('type'),reference:data.get('reference'),answer:data.get('type')?'':data.getAll('key').join(''),
      why:data.get('why'),note:staging?data.get('note'):q.note,image:imageData})
  }
  function updatePreview() {
    if ($('livePreview').open) $('previewBox').innerHTML=questionPreview(fields())
  }
  function changed() {
    draftDirty=true
    $('problem').textContent=''
    updatePreview()
  }
  form.oninput=changed
  $('itemType').onchange=e=>{
    $('objectiveFields').hidden=!!e.target.value
    $('referenceField').hidden=!e.target.value
    changed()
  }
  $('livePreview').ontoggle=()=>{ if (form.isConnected) updatePreview() }
  $('moreChoice').onclick=()=>{
    const next=$('choices').querySelector('[hidden]')
    next.hidden=false
    next.querySelector('textarea').focus()
    $('moreChoice').hidden=!$('choices').querySelector('[hidden]')
  }
  $('trueFalse').onclick=()=>{
    const apply=()=>{
      form.querySelectorAll('[name="option"]').forEach((el,k)=>el.value=['正确','错误'][k]||'')
      form.querySelectorAll('[name="key"]').forEach(el=>el.checked=false)
      changed()
    }
    if (fields().options.length) ask('替换现有选项？','将填入“正确”和“错误”两个选项，并清空勾选。','替换选项',apply)
    else apply()
  }
  function setImage(data) {
    imageData=data
    $('removeImage').hidden=!data
    $('imagePreview').innerHTML=questionImage({image:data})
    $('imageProblem').textContent=''
    changed()
  }
  $('removeImage').onclick=()=>{imageTicket++; $('saveItem').disabled=false; setImage('')}
  $('pickImage').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if (!file) return
    const ticket=++imageTicket
    $('saveItem').disabled=true
    try {
      if (file.size>1024*1024) throw Error('题图超过 1 MB，请选择较小的图片。')
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result)
        reader.onerror=()=>reject(Error('图片读取失败'))
        reader.readAsDataURL(file)
      })
      if (!isImage(data)) throw Error('请选择 PNG、JPG 或 WebP 图片。')
      const test=new Image()
      test.src=data
      await test.decode()
      if (form.isConnected && ticket===imageTicket) setImage(data)
    } catch (error) {
      if (form.isConnected && ticket===imageTicket) $('imageProblem').textContent=error.name==='EncodingError'?'图片损坏或格式不受支持。':error.message
    } finally {
      if (form.isConnected && ticket===imageTicket) $('saveItem').disabled=false
    }
  }
  function back() {
    draftDirty=false
    if (review) { knowledge(); window.kwizProof.show() }
    else if (staging) importPage()
    else if (['题库','复习','归档'].includes(page)) manager()
    else render()
    scrollTo(0,returnY)
  }
  $('closeEditor').onclick=$('cancelEditor').onclick=()=>{
    if (draftDirty) ask('放弃本次修改？','已输入但未保存的内容将丢失。','放弃修改',back,true)
    else back()
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const item=fields(), errors=problems(item)
    if (errors.length) { $('problem').textContent=errors.join('，')+'。'; return }
    if (staging) {
      updateImportRow(importIndex,item)
      back()
      notify('已更新预览，确认导入后写入题库')
      return
    }
    if(review&&Q.some(a=>a.sourceId===q.sourceId)){
      $('problem').textContent='此条已经入库。请在题库或归档中查看。'
      return
    }
    if (Q.some((a,j)=>j!==i && active(a) && questionKey(a)===questionKey(item))) {
      $('problem').textContent='此题已在目标题库中。'
      return
    }
    const version=!!Q[i] && (q.title!==item.title || JSON.stringify(q.options)!==JSON.stringify(item.options) ||
      q.answer!==item.answer || questionType(q)!==questionType(item) || q.reference!==item.reference ||
      (q.image||'')!==(item.image||''))
    const write=async ()=>{
      if(!form.isConnected||$('saveItem').disabled)return
      $('saveItem').disabled=true
      const next=Q.slice()
      if (q.topic!==item.topic || q.bank!==item.bank) item.note=''
      if(review)Object.assign(item,{sourceId:q.sourceId,sourcePages:q.sourcePages,sectionOnly:!review.matched})
      if (!Q[i]) next.push(item)
      else if (!version) next[i]={...q,...item,method:item.method}
      else {
        next[i]={...q,retired:true}
        next.push({...item,sourceId:q.bioId||q.sourceId,sourcePages:q.sourcePages,sectionOnly:q.sectionOnly,book:q.book,hard:q.hard,star:q.star,tags:q.tags,memo:q.memo})
      }
      const saved=version && db.saved ? db.saved.map(entry=>entry.kind==='paper'?
        {...entry,items:entry.items.map(id=>id===i?next.length-1:id)}:entry):db.saved
      if (!await replaceQuestions(next,saved)) {
        $('saveItem').disabled=false
        $('problem').textContent='未保存。请检查本地存储空间或使用更小的题图。'
        return
      }
      draftDirty=false
      if (version && selectedIds.delete(i)) selectedIds.add(next.length-1)
      if(review){back();return}
      if (i==null) go('题库',item.bank)
      else back()
      notify(version?'已保存新版本，原作答仍可回顾':'题目已保存')
    }
    if (version) ask('保存为新版本？','题干、题图、选项或答案已修改。新版本从未做开始，旧版保留在历史和已生成的题单中。','保存新版本',write)
    else write()
  }
}
function questionPreview(q) {
  return `<div class="preview-content">
    ${q.method?`<small>考法 · ${esc(q.method)}</small>`:''}
    <h3 class="notes">${rich(q.title||'待填写题干')}</h3>${questionImage(q)}
    ${q.options.map((o,k)=>`<div class="notes">${ABC[k] || k+1}. ${rich(o)}</div>`).join('')}
    ${isWritten(q)?`<p class="notes"><b>${q.type} · 参考答案</b>　${rich(q.reference||'待补充')}</p>`:`<p><b>答案　${esc(q.answer||'待补充')}</b></p>`}
    <div class="notes">${rich(q.why||'暂无解析')}</div>
    ${q.note?`<div class="notes muted">${rich(q.note)}</div>`:''}</div>`
}
