// The question index is the stable identifier used by v0.4 attempts and frozen runs.
const {host:kwizHost='local', account:kwizUser=''} = document.documentElement.dataset
const member = kwizHost==='member', guest = kwizHost==='guest', cloudEnabled = member || kwizHost==='private'
const storeKey = member ? 'user:'+kwizUser : guest ? 'visitor' : 'kwiz1'
const practiceKey = 'kwiz-practice'+(member ? '-'+kwizUser : guest ? '-visitor' : '')
let lastSaved = null, readError = '', unsaved = false, stale = false

// A single pending response belongs to a single run in this account. Flush the full
// record on navigation, on backgrounding, or after typing stops.
const draftKey='kwiz-response:'+storeKey
let pendingResponse=null,responseTimer
function readResponse(data) {
  pendingResponse=localStorage.getItem(draftKey)
  if(!pendingResponse)return
  try {
    const {runId,k,id,response}=JSON.parse(pendingResponse),r=data.run
    if(runId&&runId===r?.runId&&r.pos===k&&r.items[k]===id&&isWritten(data.questions[id])&&
        r.scores[k]==null&&!r.revealed?.[k]&&typeof response==='string'){
      r.responses??=[]
      r.responses[k]=response
    }
  }catch{ /* Keep the full, validated record available even if the draft was interrupted. */ }
}
function flushResponse(){
  if(!pendingResponse||stale||readError||loadingPictures)return
  const ok=save()
  const label=$('responseStatus')
  if(label)label.textContent=ok?'草稿已保存':'未能保存，请导出备份'
}
function keepResponse(r,k){
  if(!lastSaved||lastSaved.length<128*1024||unsaved||stale||readError||!window.crypto?.randomUUID)return save()
  // Old/portable runs acquire a durable ID before their first journal write.
  if(!r.runId){r.runId=crypto.randomUUID();return save()}
  try{
    if(localStorage.getItem(draftKey)!==pendingResponse||
       !pendingResponse&&localStorage.getItem(storeKey)!==lastSaved)return save()
    const value=JSON.stringify({runId:r.runId,k,id:r.items[k],response:r.responses[k]})
    localStorage.setItem(draftKey,value)
    pendingResponse=value
    clearTimeout(responseTimer)
    responseTimer=setTimeout(flushResponse,320)
    return true
  }catch{return save()}
}

function validData(data,local=false) {
  const qs = data?.questions
  const str = v => typeof v === 'string'
  const optional = (v, test) => v == null || test(v)
  const list = (v, test) => Array.isArray(v) && v.every(test)
  const idsValid = i => Number.isInteger(i) && i >= 0 && i < qs.length
  const letters = v => str(v) && /^[A-H]*$/.test(v) && new Set(v).size === v.length
  const choice = (v, id) => letters(v) && [...v].every(c => ABC.indexOf(c) < qs[id].options.length)
  const bool = v => typeof v === 'boolean'
  const millis = v => Number.isFinite(v) && v >= 0 && v <= 8640000000000000
  const runValid = (r, depth = 0) => {
    if (!r || depth > 1 || !list(r.items, idsValid) || !r.items.length ||
        !Number.isInteger(r.pos) || r.pos < 0 || r.pos > r.items.length) return false
    const within = (arr, test) => Array.isArray(arr) && arr.length <= r.items.length &&
      arr.every((v,k) => v == null || test(v,r.items[k]))
    return optional(r.pick, v => letters(v) && (!v || (r.pos < r.items.length && choice(v,r.items[r.pos])))) &&
      optional(r.picks, a => within(a, choice)) && within(r.scores, bool) &&
      optional(r.eliminated, a => within(a,choice)) &&
      optional(r.times,a=>within(a,millis)) &&
      optional(r.attemptIds,a=>within(a,(v,id)=>Number.isInteger(v) && v>=0 && data.attempts?.[v]?.id===id)) &&
      optional(r.flags, a => within(a, bool)) && optional(r.exam, bool) &&
      optional(r.revealed, a => within(a, bool)) && optional(r.paper, a => within(a, bool)) &&
      optional(r.responses, a => within(a, str)) && optional(r.expired,bool) &&
      optional(r.limit, v => r.exam===true && millis(v) && v>0) && optional(r.deadline,millis) &&
      optional(r.order, a => within(a, (v,id) => choice(v,id) && v.length === qs[id].options.length)) &&
      optional(r.extraIds, a => list(a, idsValid)) && optional(r.elapsed, millis) && optional(r.returnY,millis) &&
      optional(r.parent, p => runValid(p, depth+1))
  }
  return list(qs, q => q && [q.bank,q.topic,q.title].every(str) &&
    list(q.options,str) && (isWritten(q) ?
      !q.options.length && q.answer==='' && str(q.reference) && !!q.reference.trim() :
      q.options.length >= 2 && q.options.length <= 8 && letters(q.answer) && q.answer.length &&
        [...q.answer].every(c => ABC.indexOf(c) < q.options.length)) &&
    [q.why,q.note,q.memo,q.method].every(v => optional(v,str)) && optional(q.missingImage,bool) &&
    (!q.image || isImage(q.image) || local && pictureRef(q.image)) &&
    optional(q.sourcePages,pages=>Array.isArray(pages)&&pages.length===3&&pages.every((n,i)=>Number.isInteger(n)&&n>0&&n<=[289,175,340][i]))&&
    optional(q.tags, a => list(a,str)) && optional(q.ok,bool) && optional(q.due,millis)) &&
    list(data.history,str) &&
    optional(data.reading,r=>r&&Number.isInteger(r.volume)&&r.volume>=0&&r.volume<=2&&
      Array.isArray(r.positions)&&r.positions.length===3&&r.positions.every((p,i)=>Number.isInteger(p)&&p>=1&&p<=[289,175,340][i])&&millis(r.updated)&&
      optional(r.pageTimes,t=>Array.isArray(t)&&t.length===3&&t.every(millis))) &&
    optional(data.goal,n=>Number.isInteger(n)&&n>=1&&n<=500) &&
    optional(data.batchSize,n=>Number.isInteger(n)&&n>=1&&n<=100) &&
    optional(data.cards,a => list(a,c => c && [c.bank,c.topic,c.note,c.steps,c.traps,c.source].every(str))) &&
    optional(data.attempts, a => list(a, x => x && idsValid(x.id) && choice(x.pick,x.id) && optional(x.response,str) &&
      optional(x.duration,millis) && optional(x.reason,str) && optional(x.reflection,str) && millis(x.time) && bool(x.ok))) &&
    optional(data.run, r => runValid(r)) && optional(data.suspended, a => list(a,r => runValid(r))) &&
    optional(data.reports, a => list(a,r => runValid(r) && r.pos===r.items.length && millis(r.at) && Number.isInteger(r.no))) &&
    optional(data.saved, a => list(a, s => s && str(s.name) && s.name.trim()===s.name && s.name.length<=24 &&
      (s.kind==='filter' || s.kind==='paper') && optional(s.bank,str) && optional(s.topic,str) &&
      optional(s.type,str) && optional(s.state,str) && optional(s.word,str) &&
      optional(s.tags,v=>list(v,str)) && optional(s.allTags,bool) &&
      optional(s.amount, v => Number.isInteger(v) && v>=1 && v<=10000) &&
      optional(s.random,bool) && optional(s.exam,bool) && optional(s.shuffle,bool) &&
      optional(s.minutes, v => [0,5,10,15,30,45,60,90,120,150,180].includes(v)) &&
      (s.kind==='filter' || list(s.items, idsValid) && s.items.length)))
}
function loadData() {
  try {
    lastSaved = localStorage.getItem(storeKey)
    if (lastSaved !== null) {
      const data = JSON.parse(lastSaved)
      if (!validData(data,true)) throw Error()
      readResponse(data)
      return data
    }
  } catch {
    readError = lastSaved == null ? '无法访问浏览器存储。' : '本地记录无法读取，已保留原始数据。'
  }
  return { questions:structuredClone(seed), history:[] }
}
function storageWarning(message = '') {
  const box = $('warning')
  box.hidden = !message
  box.innerHTML = !message ? '' : `<span>${esc(message)}</span>
    ${readError && lastSaved ? '<button onclick="downloadRaw()">下载原始数据</button>' : ''}
    <button onclick="downloadBackup()">${Q.some(q=>q.missingImage)?'导出可读内容':'导出当前备份'}</button>
    ${readError && Q.some(q=>q.missingImage)?'<button onclick="location.reload()">重试读取</button>':''}
    ${stale ? '<button onclick="location.reload()">载入最新进度</button>' : ''}
    ${readError ? `<button onclick="go('备份')">恢复备份</button>` : ''}`
}
function persist(data, replace = false, keys=pictureKeys) {
  try {
    if (readError && !replace) throw Error()
    if (localStorage.getItem(storeKey) !== lastSaved || !replace && localStorage.getItem(draftKey)!==pendingResponse) {
      stale = true
      throw Error()
    }
    window.identifyCloud?.(data)
    const next = JSON.stringify(storageRecord(data,keys))
    localStorage.setItem(storeKey, next)
    lastSaved = next
    clearTimeout(responseTimer)
    if(pendingResponse||replace)localStorage.removeItem(draftKey)
    pendingResponse=null
    if (!replace) window.cloudChanged?.()
    unsaved = stale = false
    storageWarning()
    return true
  } catch {
    if (data === db) unsaved = true
    storageWarning(stale ? '另一个页面已更新题库。为避免覆盖，本页已暂停保存。请先导出本页进度再载入最新数据。' :
      (readError || '浏览器空间不足或限制了存储。') + (unsaved ? '当前更改仅在本页，关闭前请导出备份。' : '未写入更改，原数据保留。'))
    return false
  }
}
function save() { recordTime(); return persist(db) }
async function replaceQuestions(questions,saved=db.saved) {
  if (!await persistLibrary({...db,questions,saved})) return false
  if (saved) db.saved=saved
  db.questions = Q = questions
  return true
}
window.addEventListener('storage', event => {
  if ((event.key === storeKey && event.newValue !== lastSaved) || (event.key===draftKey && event.newValue!==pendingResponse) || event.key === null) {
    stale = true
    storageWarning('另一个页面已更新题库。请载入最新进度后再作答。')
  }
})
window.addEventListener('beforeunload', event => {
  flushResponse()
  if (unsaved || writingPictures || hasDraft()) {
    event.preventDefault()
    event.returnValue = true
  }
})
function downloadJSON(text, prefix) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type:'application/json' }))
  const today = new Date()
  link.download = prefix + '-' + new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10) + '.json'
  link.hidden=true
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
function downloadRaw() { downloadJSON(lastSaved, 'Kwiz-original') }
function downloadBackup() {
  downloadJSON(JSON.stringify({kwiz:1,data:db}), Q.some(q=>q.missingImage)?'Kwiz-incomplete':'Kwiz')
}
function backupPage() {
  app.innerHTML = `<div class="narrow">${backBtn("go('首页')",'首页')}
    <h1>备份与恢复</h1>${cloudPanel()}<section class="panel">
    <h2>${icon('hard-drive',22)} 本地数据</h2>
    <p>${ids().length} 道在用题目，${Q.length-ids().length} 道归档或旧版本，${db.attempts?.length || 0} 次作答。</p>
    ${storageInfo()}
    <p class="muted">备份包含题图、知识卡、笔记、标记、复习计划、保存的练习、练习记录和未完成的答题进度。更换浏览器、移动网页或清理数据前，请先下载。</p>
    <button class="primary" onclick="downloadBackup()">${icon('download')}${Q.some(q=>q.missingImage)?'下载可读内容':'下载完整备份'}</button>
    </section><section class="panel"><h2>${icon('archive-restore',22)} 从备份恢复</h2>
    <p>${cloudEnabled?'恢复后会同步到当前账号的其他设备。请先确认已同步，并下载完整备份。':'恢复将替换此浏览器中的全部 Kwiz 数据。请先备份当前数据。'}</p>
    <label class="button file-label">${icon('upload')}选择备份文件<input type="file" accept=".json" onchange="readBackup(this.files[0]);this.value=''"></label>
    <div id="restoreInfo" role="status"></div></section>
    <footer>${esc(document.querySelector('[name=application-name]').content)}</footer></div>`
}
let restoreTicket = 0
async function readBackup(file) {
  const box = $('restoreInfo'), ticket = ++restoreTicket
  box.replaceChildren()
  if (!file) return
  try {
    const {kwiz,data} = JSON.parse((await file.text()).replace(/^\uFEFF/,''))
    if (kwiz !== 1 || !validData(data)) throw Error()
    if (ticket !== restoreTicket || !box.isConnected) return
    const missing=data.questions.filter(q=>q.missingImage).length
    box.innerHTML = `<p>${esc(file.name)}，共 ${data.questions.length} 道题（含旧版和归档）、${data.history.length} 次练习。</p>
      ${missing?`<p class="callout">这份备份有 ${missing} 道题缺图，恢复后需要重新补图。</p>`:''}
      <button class="danger">替换并恢复</button>`
    box.querySelector('button').onclick = () => ask('确认恢复备份？',
      cloudEnabled?'将替换当前账号的题库和学习进度，并同步到其他设备。请先备份。':'恢复后，当前题库和学习进度将全部由所选备份替换。', '替换并恢复', async () => {
        if (!await persistLibrary(data,true)) {
          box.textContent = '恢复失败，未覆盖原数据。请检查浏览器存储。'
          return
        }
        rememberPractice(false)
        location.reload()
      },true)
  } catch {
    if (ticket === restoreTicket) box.textContent = '无法读取备份。请使用 Kwiz「下载完整备份」生成的 JSON 文件。'
  }
  if(ticket===restoreTicket&&box.isConnected)box.scrollIntoView({block:'nearest'})
}
