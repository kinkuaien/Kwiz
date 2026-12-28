// Keep filters, selections and scroll positions in this tab's memory, never in the URL.
// History entries contain only two numbers. No question text, images or answers are copied.
const trail={
  session:Date.now(), at:0, views:new Map(), enabled:false, returning:null,
  runs:new WeakMap(), sequence:0
}
function runToken(r) {
  if (!r) return 0
  if (!trail.runs.has(r)) trail.runs.set(r,++trail.sequence)
  return trail.runs.get(r)
}
function beginTrail() {
  try {
    const state=history.state
    if (Number.isSafeInteger(state?.kwizView) && Number.isSafeInteger(state.step) && state.step>=0) {
      trail.session=state.kwizView
      trail.at=state.step
    }
    history.replaceState({kwizView:trail.session,step:trail.at},'')
    history.scrollRestoration='manual'
    trail.enabled=true
    rememberScreen()
  } catch { /* The in-app controls also work without session history. */ }
}
function rememberScreen(leaving=false) {
  if (!trail.enabled) return
  const prior=trail.views.get(trail.at)
  const view={page,bank,filter,y:$('editForm')?returnY:scrollY}
  if (['题库','复习','归档'].includes(page)) {
    Object.assign(view,{word,topicFilter,typeFilter,questionSort,filtersOpen,examMode,examMinutes,shuffleMode,tagFilter:[...tagFilter],
      requireAllTags,count,listIndex,selected:[...selectedIds],savedOpen:!!app.querySelector('.saved-block[open]')})
  }
  if (page==='知识库') Object.assign(view,{topicBank,topicSearch,topicPage})
  if (page==='历史') view.historyPageIndex=historyPageIndex
  if (page==='回顾') view.report=reviewing?.r?.no
  if (page==='练习') {
    // start() and leaveResult() may already have switched db.run by the time go() is called.
    if (leaving && prior) Object.assign(view,{run:prior.run,report:prior.report})
    else Object.assign(view,{run:runToken(db.run),report:db.run?.no})
  }
  if (page==='首页') view.pausedOpen=!!app.querySelector('.paused.panel[open]')
  trail.views.set(trail.at,view)
}
function pushScreen(next) {
  if (!trail.enabled || page===next) return
  rememberScreen(true)
  const step=trail.at+1
  try {
    history.pushState({kwizView:trail.session,step},'')
    trail.at=step
    for (const i of trail.views.keys()) if (i>=step || i<step-60) trail.views.delete(i)
  } catch { trail.enabled=false }
}
function restoreScreen(v) {
  if (v.selected) {
    filtersOpen=!!v.filtersOpen
    questionSort=v.questionSort||'默认排序'
    word=v.word; topicFilter=v.topicFilter; typeFilter=v.typeFilter
    examMode=v.examMode; examMinutes=v.examMinutes; shuffleMode=v.shuffleMode
    tagFilter=[...v.tagFilter]; requireAllTags=v.requireAllTags
    count=v.count; listIndex=v.listIndex; selectedIds=new Set(v.selected)
  }
  if (v.page==='知识库') { topicSearch=v.topicSearch; topicBank=v.topicBank; topicPage=v.topicPage }
  if (v.page==='历史') historyPageIndex=v.historyPageIndex||0
}
function backToView(step) {
  const view=trail.views.get(step) || {page:'首页'}
  rememberScreen(true)
  let target=view.page
  if (target==='练习' && (!db.run || runToken(db.run)!==view.run)) target=view.report?'回顾':'首页'
  if (target==='回顾') {
    historyIndex=db.reports?.findIndex(r=>r.no===view.report) ?? -1
    if (historyIndex<0) target='历史'
  }
  const inStudy=page==='练习' && db.run?.pos<db.run?.items.length
  let saved=false
  if (inStudy && !checkDeadline()) {
    pauseClock()
    delete db.run.deadline
    saved=save()
  }
  trail.at=step
  go(target,view.bank,view.filter,true,target===view.page?view:{page:target})
  if (saved) notify('已保存，回到首页可以继续练习')
}
window.addEventListener('popstate',event=>{
  const state=event.state
  if (!trail.enabled || state?.kwizView!==trail.session || !Number.isInteger(state.step)) return
  const step=state.step
  if (step===trail.at) {
    const done=trail.returning
    trail.returning=null
    done?.()
    return
  }
  // Restore the current history position before closing a dialog or asking about an edit.
  if (writingPictures || $('sessionLock')?.open || $('readerDialog')?.open || $('accountDialog')?.open || modal.open || $('editForm') || hasDraft()) {
    const distance=step-trail.at
    trail.returning=()=>{
      if (writingPictures) return
      if ($('readerDialog')?.open) return $('readerDialog').close()
      if ($('accountDialog')?.open) return $('closeAccount').click()
      if ($('sessionLock')?.open) return
      if (modal.open) return closeDialog()
      if ($('editForm')) return $('cancelEditor').click()
      if (hasDraft()) ask('离开当前页面？','未保存的校对内容将丢失。','放弃更改',()=>{
        draftDirty=false
        if (importState) importState.changed=false
        history.go(distance)
      },true)
    }
    history.go(-distance)
    return
  }
  backToView(step)
})
