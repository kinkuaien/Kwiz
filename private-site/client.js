;(()=>{
const accountHeaders=member?{'X-Account':kwizUser}:{}
const catalogue=new Map(seed.map(q=>[q.bioId,q]))
const equal=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)
const uid=q=>q.syncId||q.bioId
function pack(data,defaults=catalogue){
  const questions=data.questions.map(q=>{
    const source=defaults.get(q.bioId)
    if(!source)return q
    const patch={bioId:q.bioId}
    for(const key in q)if(!equal(q[key],source[key]))patch[key]=q[key]
    return patch
  })
  return {...data,questions}
}
function expand(data){
  const questions=data.questions.map(q=>({...catalogue.get(q.bioId),...q}))
  const seen=new Set(questions.map(q=>q.bioId))
  for(const q of seed)if(!seen.has(q.bioId))questions.push(structuredClone(q))
  return {...data,questions}
}
function identify(data){
  const seen=new Set()
  for(const q of data.questions){
    if(!uid(q)||seen.has(uid(q)))q.syncId=crypto.randomUUID()
    seen.add(uid(q))
  }
}
window.identifyCloud=identify
const store=idbKeyval.createStore('kwiz-sync-v2'+(member?'-'+kwizUser:''),'records')
const emptyBase=()=>pack({questions:seed,history:[]})
const snapshot=data=>JSON.parse(JSON.stringify(data))
let baseline,version,flight,timer,oldCatalogue,pending,ready=false,applying=false
let changed=false,retry=0,rerun=false,important=false,checked=false
const blocked=()=>readError||pendingResponse||unsaved||stale||writingPictures||loadingPictures||Q.some(q=>q.missingImage)
const canApply=()=>!hasDraft()&&!modal.open&&!$('accountDialog')?.open&&!$('readerDialog')?.open&&!$('editForm')&&['首页','备份','统计','复习','题库','知识库','设置'].includes(page)&&!app.contains(document.activeElement?.closest?.('input,textarea,select,[contenteditable]')||null)
function displayStatus(){
  for(const el of document.querySelectorAll('[data-cloud]'))el.textContent=window.cloudMessage
  const hint=$('syncHint')
  if(!hint)return
  hint.hidden=!important
  hint.textContent=important?window.cloudMessage:''
}
function status(message,attention=false){
  important=attention
  window.cloudMessage=message
  displayStatus()
}
function queue(delay=420){
  clearTimeout(timer)
  timer=setTimeout(sync,delay)
}
function schedule(){
  if(applying)return
  changed=true
  if(!navigator.onLine){status('离线中 · 联网后自动同步',true);return}
  if(window.cloudExpired){status('登录已过期，请回首页重新登录',true);return}
  status('待同步')
  queue()
}
function failed(){
  retry++
  status(navigator.onLine?'同步失败 · 将自动重试':'离线中 · 联网后自动同步',true)
  if(navigator.onLine)queue(Math.min(60000,1500*2**Math.min(5,retry-1)))
}
// Pending edits or a deferred merge must not keep a revoked device unlocked.
// A connectivity error is not evidence that the session has been revoked.
let sessionCheck
async function checkSession(){
  if(!member||window.cloudExpired||!navigator.onLine||sessionCheck||flight)return
  const ticket=sessionCheck={}
  try{
    const res=await fetch('/session',{headers:accountHeaders,cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(sessionCheck===ticket&&res.status===401)expired()
  }catch{}finally{if(sessionCheck===ticket)sessionCheck=null}
}
function expired(){
  if(window.cloudExpired)return
  window.cloudExpired=true
  sessionCheck=null
  if($('readerDialog')?.open)$('readerDialog').close()
  if(modal.open&&($('loginDevices')||$('proofBody')))modal.close()
  status('登录已过期，请重新登录',true)
  if(!member||!$('sessionLock'))return
  if($('accountDialog').open)$('accountDialog').close()
  suspendClock()
  document.documentElement.setAttribute('data-session-locked','')
  $('sessionLock').showModal()
}
window.resumeCloudSession=()=>{
  if(!member||!window.cloudExpired)return
  window.cloudExpired=false
  document.documentElement.removeAttribute('data-session-locked')
  $('sessionLock').close()
  if(page==='练习'&&db.run?.pos<db.run?.items.length)startClock(db.run)
  checked=false
  pending=null
  retry=0
  sync()
}
async function init(){
  if(ready)return
  const [state,last]=await idbKeyval.getMany(['base','catalogue'],store)
  // A freshly cleared localStorage must read the account again, even when IndexedDB survived.
  const reusable=lastSaved!==null&&state?.data&&state.version
  baseline=reusable?state.data:emptyBase()
  version=reusable?state.version:null
  if(last&&lastSaved!==null&&!equal(last,seed))oldCatalogue=new Map(last.map(q=>[q.bioId,q]))
  else if(!last||!reusable)await idbKeyval.set('catalogue',seed,store)
  ready=true
}
function sameContent(a,b){
  if(a===b)return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
  const keys=Object.keys(a)
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameContent(a[k],b[k]))
}
async function writeRecord(data,tag){
  const body=JSON.stringify({kwiz:2,data})
  const res=await fetch('/sync',{method:'PUT',
    headers:{...accountHeaders,'X-Kwiz':'1','If-Match':tag,'Content-Type':'application/json'},
    body,keepalive:document.hidden&&new Blob([body]).size<60000,signal:AbortSignal.timeout(20000)})
  if(res.status===401){expired();return}
  if(res.status===412){pending=null;checked=false;status('合并其他设备的进度…');rerun=true;return}
  if(res.status===413){status('资料过大，请先导出备份并减少大图',true);return}
  if(!res.ok||!res.headers.has('ETag'))throw Error('write failed')
  return res.headers.get('ETag')
}
async function synchronize(){
  if(blocked()){status('等待本地保存',true);void checkSession();return}
  if(!navigator.onLine){status('离线中 · 联网后自动同步',true);return}
  await init()
  if(blocked())return
  let tag,remote,upgrade=false
  // A conditional write can skip the preceding GET once this tab has checked the baseline.
  if(pending){
    ;({data:remote,tag}=pending)
  }else if(checked&&changed&&version&&!oldCatalogue){
    tag=version
    remote=baseline
  }else{
    const res=await fetch('/sync',{cache:'no-store',headers:{...accountHeaders,...(version?{'If-None-Match':version}:{})},signal:AbortSignal.timeout(15000)})
    if(res.status===401){expired();return}
    if(![200,204,304].includes(res.status))throw Error('read failed')
    if(window.cloudExpired)return
    retry=0
    if(res.status===304&&checked&&!changed&&!oldCatalogue){status('已同步');return}
    tag=res.status===304?version:res.status===204?'new':res.headers.get('ETag')
    if(!tag)throw Error('Missing version')
    if(res.status===200){
      const payload=await res.json()
      if(![1,2].includes(payload?.kwiz)||!validData(expand(payload.data)))throw Error('Invalid remote record')
      upgrade=payload.kwiz===1
      remote=pack(expand(payload.data))
      identify(remote)
    }else if(res.status===304)remote=baseline
  }
  if(blocked())return
  if(db.questions.some(q=>!uid(q))){
    identify(db)
    if(!persist(db))throw Error('Local ID save failed')
  }
  const original=lastSaved
  const local=snapshot(pack(db,oldCatalogue))
  let merged
  if(!remote||remote===baseline)merged=local
  else if(sameContent(local,baseline))merged=remote
  else merged=mergeCloudData(baseline,local,remote,(r,questions)=>summaryText(r,expand({questions}).questions))
  const full=expand(merged)
  if(!validData(full))throw Error('Invalid merge')
  if(!remote||upgrade||!sameContent(remote,merged)){
    status('同步中…')
    tag=await writeRecord(merged,tag)
    if(!tag)return
  }
  const apply=!!oldCatalogue||!sameContent(local,merged)||Q.length!==full.questions.length
  if(original!==lastSaved||blocked()){
    // Reconcile against the accepted snapshot next time, never replace newer edits.
    pending={data:merged,tag}
    changed=true
    rerun=true
    return
  }
  if(apply&&!canApply()){
    pending={data:merged,tag}
    changed=false
    status('有其他设备的更新，回首页接收',true)
    return
  }
  if(apply){
    applying=true
    try{
      if(!await persistLibrary(full))throw Error('Cannot apply locally')
      for(const key of Object.keys(db))delete db[key]
      Object.assign(db,full)
      Q=db.questions
      if(['复习','题库'].includes(page))selectedIds.clear()
      render()
    }finally{applying=false}
  }
  // expand() retains nested session arrays. Never let later answers mutate the baseline.
  baseline=apply?structuredClone(merged):merged
  version=tag
  pending=null
  checked=true
  retry=0
  changed=false
  const changes=[['base',{data:baseline,version}]]
  if(oldCatalogue)changes.push(['catalogue',seed])
  await idbKeyval.setMany(changes,store)
  oldCatalogue=undefined
  if(!changed)status('已同步')
}
function sync(){
  clearTimeout(timer)
  if(window.cloudExpired)return Promise.resolve()
  if(flight){rerun=true;return flight}
  flight=(async()=>{
    // A manual check waits for its own version conflict to be reconciled.
    for(let pass=0;pass<3;pass++){
      rerun=false
      await synchronize()
      if(!rerun||window.cloudExpired||blocked())return
    }
  })().catch(()=>{rerun=false;failed()}).finally(()=>{
    flight=null
    if(rerun&&!window.cloudExpired&&!blocked()){rerun=false;queue(650)}
  })
  return flight
}
window.showCloudStatus=displayStatus
window.hasCloudChanges=()=>changed||!checked||!!retry
window.cloudChanged=schedule
window.cloudSync=sync
window.cloudHome=()=>{
  if(!applying&&(pending||changed||!checked)&&!window.cloudExpired)queue(80)
}
window.addEventListener('online',()=>{retry=0;sync()})
window.addEventListener('offline',()=>status('离线中 · 联网后自动同步',true))
window.addEventListener('focus',()=>{if(!window.cloudExpired)sync()})
document.addEventListener('visibilitychange',()=>{
  if(!window.cloudExpired&&(!document.hidden||changed))sync()
})
window.addEventListener('pagehide',()=>{if(changed&&!window.cloudExpired)sync()})
modal.addEventListener('close',()=>{if(pending&&canApply())queue(120)})
setInterval(()=>{
  if(document.hidden||window.cloudExpired)return
  if(retry||blocked()||(pending&&!canApply()))void checkSession()
  else sync()
},12000)
status('正在同步…')
sync()
})()
