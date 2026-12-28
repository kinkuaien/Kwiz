let importState=null, importTicket=0
const importSize=25
const stageLabels={all:'全部',ready:'可导入',invalid:'需修正',duplicate:'重复',skipped:'已跳过'}
function clearImport() { importState=null; importTicket++ }
function importPage() {
  app.innerHTML=`<div class="import-view narrow">
    <div class="page-head row between"><h1>导入题库</h1>
      <button class="link" onclick="go('备份')">恢复完整备份${icon('chevron-right',16)}</button></div>
    <section class="panel import-panel">
      <details id="sources" ${importState?'':'open'}>
        <summary>${importState?'重新选择文件或粘贴内容':'选择导入方式'}</summary>
        <div class="dropzone" id="drop">
          <span class="tint blue">${icon('cloud-upload',27)}</span>
          <div class="grow"><h2>拖入题库文件</h2><small>支持 Markdown、Excel（.xlsx）、CSV 和 JSON</small></div>
          <label class="file-label button primary">选择文件<input id="upload" type="file" accept=".md,.markdown,.json,.xlsx,.csv,.tsv"></label>
        </div>
        <details class="paste-area"><summary>${icon('clipboard-paste',17)}直接粘贴题目</summary>
          <textarea aria-label="粘贴题目" id="pasteInput" rows="7" placeholder="粘贴 Markdown、JSON、CSV，或从 Excel 复制包含表头的单元格"></textarea>
          <button class="primary" onclick="pastePreview()">预览粘贴内容</button>
        </details>
        <div class="templates row"><span>下载示例</span>
          <a href="${templateDownloads['template.md']}" download="template.md">${icon('file-text',16)}Markdown</a>
          <a href="${templateDownloads['template-written.md']}" download="template-written.md">自评题</a>
          <a href="${templateDownloads['template.xlsx']}" download="template.xlsx">${icon('file-spreadsheet',16)}Excel</a>
          <a href="${templateDownloads['template.csv']}" download="template.csv">CSV</a>
          <a href="${templateDownloads['template.json']}" download="template.json">${icon('file-json',16)}JSON</a>
        </div>
        <small>Excel 只读取第一张表，请先替换 5 道示例题。CSV 请用 UTF-8。保留模板列名，答案用 A 至 H，多选可写 AC。公式用 $…$ 包裹。选填「考法」，加练时会优先匹配。</small>
        <details class="prompt"><summary>将 PDF 整理为题库</summary>
          <p>将下面的提示词和你可以分享的 PDF 交给 AI，拿到 Markdown 后在上方导入，再逐题核对。</p>
          <textarea id="promptText" rows="6" readonly aria-label="PDF 转题库提示词" onclick="this.select()">${esc(pdfPrompt)}</textarea>
          <button onclick="copyPrompt(this)">${icon('copy',16)}复制提示词</button>
        </details>
      </details>
      <p id="importError" role="alert"></p>
    </section><div id="review"></div></div>`
  const zone=$('drop')
  $('upload').onchange=e=>{ preview(e.target.files[0]); e.target.value='' }
  zone.ondragover=e=>{ e.preventDefault(); zone.classList.add('drag') }
  zone.ondragleave=()=>zone.classList.remove('drag')
  zone.ondrop=e=>{
    e.preventDefault()
    zone.classList.remove('drag')
    if (e.dataTransfer.files.length!==1) { $('importError').textContent='请一次拖入一份题库。'; return }
    preview(e.dataTransfer.files[0])
  }
  if (importState) renderImport()
}
async function copyPrompt(btn) {
  try { await navigator.clipboard.writeText(pdfPrompt) }
  catch {
    $('promptText').select()
    if (!document.execCommand('copy')) { btn.textContent='已选中，请手动复制'; return }
  }
  btn.textContent='已复制'
}
function pastePreview() {
  const value=$('pasteInput').value.trim()
  if (!value) { $('importError').textContent='请先粘贴题目内容。'; return }
  const format=/^[\[{]/.test(value)?'json':/^#|^```/.test(value)?'md':value.split(/\r?\n/)[0].includes('\t')?'tsv':'csv'
  preview({name:'粘贴内容.'+format,text:async()=>value})
}
async function parseFile(file, format) {
  if (format==='xlsx') return tableRows(await workbookGrid(file))
  if (!['md','markdown','csv','tsv','json'].includes(format)) throw Error('请选择 MD、XLSX、CSV 或 JSON 文件。')
  const text=(await file.text()).replace(/^\uFEFF/,'')
  if (format==='md' || format==='markdown') return markdownRows(text)
  if (format==='json') {
    const array=JSON.parse(text)
    if (array?.kwiz===1) throw Error('这是一份完整备份，请点击上方「恢复完整备份」。')
    if (!Array.isArray(array)) throw Error('JSON 顶层需要是题目数组，请参照示例。')
    return array
  }
  return tableRows(csvGrid(text,format==='tsv'?'\t':','))
}
async function preview(file,overwrite=false) {
  if (!file) return
  if (importState?.changed && !overwrite) {
    ask('重新读取题库？','替换预览后，此次校对和跳过设置将丢失。','替换预览',()=>preview(file,true))
    return
  }
  const ticket=++importTicket
  const errorBox=$('importError')
  const format=file.name?.split('.').pop().toLowerCase()||'json'
  errorBox.textContent='正在读取…'
  try {
    const parsed=await parseFile(file,format)
    if (ticket!==importTicket || !errorBox.isConnected) return
    if (!parsed.length) throw Error('未找到题目，请确认文件中包含数据行。')
    const rows=parsed.map((raw,i)=>{
      const q=cleanQuestion(raw)
      let issue=typeof raw?.invalid==='string'?raw.invalid:raw?.invalid?'题目字段有误':''
      if (raw?.image && !q.image) issue='题图需要使用内嵌 PNG、JPEG 或 WebP，请重新选择图片'
      if (raw?.image && isImage(raw.image) && !imageFits(raw.image)) {
        issue='题图超过 1 MB，请重新选择图片'
        delete q.image
      }
      if ([raw?.why,raw?.note,raw?.method].some(v=>v!=null&&typeof v!=='string')) issue='解析、知识笔记和考法应为文本'
      if (isWritten(q) && raw?.options?.length) issue='自评题含有选项，请核对题型与参考答案'
      if (raw?.reference && !isWritten(q)) issue='参考答案需要指定简答题或计算题'
      if (raw?.type && !isWritten(q) && !/^(?:单选|多选|判断|选择)题?$/.test(raw.type)) issue='题型未识别，请核对'
      if (['多选','多选题'].includes(raw?.type) && q.answer.length===1) issue='声明为多选题，请核对是否漏选'
      if (['判断','判断题'].includes(raw?.type) && q.options.join('|')!=='正确|错误') issue='判断题请用 A. 正确、B. 错误，或改为普通选择题'
      if (['单选','单选题','判断','判断题'].includes(raw?.type) && q.answer.length>1) issue='声明的题型只允许一个正确选项'
      const label=format==='json'?'第 '+(i+1)+' 项':'第 '+(raw.line||i+1)+' 行'
      const conflict=isWritten(q)&&raw?.options?.length || !isWritten(q)&&raw?.reference
      const original=conflict?{options:Array.isArray(raw.options)?raw.options.map(cleanText):[],
        answer:answerLetters(raw.answer),reference:cleanText(raw.reference)||q.reference}:null
      return {q,label,issue,index:i,skip:false,original}
    })
    const decoded=new Map()
    for (const row of rows) {
      const image=row.q.image
      if (!image) continue
      if (!decoded.has(image)) {
        const test=new Image()
        test.src=image
        try { await test.decode(); decoded.set(image,true) }
        catch { decoded.set(image,false) }
        if (ticket!==importTicket || !errorBox.isConnected) return
      }
      if (!decoded.get(image)) {
        row.issue='题图无法解码，请重新选择，或确认不需要题图后保存'
        delete row.q.image
      }
    }
    importState={name:file.name,rows,status:'all',page:0,changed:false}
    errorBox.textContent=''
    $('sources').open=false
    renderImport()
  } catch (error) {
    if (ticket!==importTicket || !errorBox.isConnected) return
    errorBox.textContent='读取失败。'+error.message+(importState?' 下方仍是上一次预览。':'')
  }
}
function classifyRows(rows) {
  const seen=new Map(Q.filter(active).map(q=>[questionKey(q),'现有题库']))
  const totals={all:rows.length,ready:0,invalid:0,duplicate:0,skipped:0}
  for (const row of rows) {
    const q=row.q, key=questionKey(q)
    row.reason=[row.issue,...problems(q)].filter(Boolean).join('，')
    if (row.skip) row.status='skipped'
    else if (row.reason) row.status='invalid'
    else if (seen.has(key)) {
      row.status='duplicate'
      row.reason='与'+seen.get(key)+'重复'
    } else {
      row.status='ready'
      seen.set(key,row.label)
    }
    totals[row.status]++
  }
  return totals
}
function setStage(status) {
  importState.status=status
  renderImport(0)
}
function renderImport(index=importState.page) {
  const state=importState
  const totals=classifyRows(state.rows)
  const entries=state.rows.filter(r=>state.status==='all'||state.status===r.status)
  state.page=Math.min(index,Math.max(0,Math.ceil(entries.length/importSize)-1))
  const start=state.page*importSize
  $('review').innerHTML=`<section class="panel staging">
    <div class="row between"><h2>导入预览</h2><small>${esc(state.name)}</small></div>
    <div class="segments row" role="group" aria-label="按校对状态筛选">
      ${Object.entries(stageLabels).map(([k,name])=>`<button aria-pressed="${state.status===k}" onclick="setStage('${k}')">${name} ${totals[k]}</button>`).join('')}</div>
    <p class="muted">只会追加可导入的题目，不会覆盖已有题目或作答记录。</p>
    ${entries.slice(start,start+importSize).map(row=>{
      const {q,label,status,reason,index:i}=row
      return `<div class="import-row line" id="row-${i}">
        <div class="row import-meta"><small>${label}</small><span class="result-tag ${status==='ready'?'good':status==='invalid'?'bad':''}">${stageLabels[status]}</span>
          <small class="grow">${esc([q.bank,q.topic].filter(Boolean).join(' · '))}</small>
          <button class="link" onclick="editor(undefined,${i})">${status==='invalid'?'修正':'编辑'}</button>
          <button class="link" onclick="skipImport(${i})">${row.skip?'撤销跳过':'跳过'}</button>
        </div>
        <details ontoggle="expandPreview(this,${i})"><summary>${rich(q.title||'缺少题干')}</summary><div></div></details>
        ${reason?`<div class="reason ${status==='invalid'?'error-text':''}">${esc(reason)}</div>`:''}</div>`
    }).join('')||empty('没有此类题目','','<button onclick="setStage(\'all\')">查看全部</button>')}
    ${pager(entries.length,state.page,importSize,'importPageAt')}
    </section>
    <div class="form-actions row between">
      <small role="status">可导入 ${totals.ready} 题，排除 ${totals.all-totals.ready} 题</small>
      <button class="primary" ${totals.ready?'':'disabled'} onclick="commitImport()">确认导入 ${totals.ready} 题</button></div>`
}
function expandPreview(details,i) {
  if (details.open && !details.lastElementChild.childNodes.length && importState)
    details.lastElementChild.innerHTML=questionPreview(importState.rows[i].q)
}
function importPageAt(i) { renderImport(i); $('review').scrollIntoView({block:'start'}) }
function skipImport(i) {
  const row=importState.rows[i]
  row.skip=!row.skip
  importState.changed=true
  renderImport()
}
function updateImportRow(i,q) {
  Object.assign(importState.rows[i],{q,original:null,issue:'',skip:false})
  importState.changed=true
}
async function commitImport(confirmed=false) {
  if (!importState) return
  const totals=classifyRows(importState.rows)
  if (!totals.ready) return
  if (totals.invalid && !confirmed) {
    ask('仍有 '+totals.invalid+' 题需要修正','继续后将只导入 '+totals.ready+' 题。取消可返回预览，逐题修正。','仅导入有效题',()=>commitImport(true))
    return
  }
  const from=Q.length
  const rows=importState.rows.filter(row=>row.status==='ready').map(row=>row.q)
  if (!await replaceQuestions(Q.concat(rows))) {
    $('importError').textContent='未能写入，预览仍保留。请检查存储空间或分批导入。'
    $('importError').scrollIntoView({block:'center'})
    return
  }
  clearImport()
  const names=[...new Set(rows.map(q=>q.bank))]
  app.innerHTML=`<section class="panel narrow import-done">
    <span class="tint teal">${icon('check-check',28)}</span><h1>已导入 ${rows.length} 道题</h1>
    <p>${esc(names.slice(0,3).join('、'))}${names.length>3?'等 '+names.length+' 个题库':''}</p>
    <p class="muted">重复 ${totals.duplicate} 题，未修正 ${totals.invalid} 题，手动跳过 ${totals.skipped} 题。</p>
    <div class="row"><button onclick="go('题库',Q[${from}].bank && ${names.length===1}?Q[${from}].bank:'')">查看题库</button>
      <button class="primary" onclick="start(Array.from({length:${rows.length}},(_,k)=>${from}+k))">练习新导入的题${icon('arrow-right',17)}</button></div>
    <button class="link" onclick="go('导入')">继续导入</button></section>`
  scrollTo(0,0)
}
