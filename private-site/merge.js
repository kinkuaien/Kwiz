// Merge v2 snapshots by identity, never by the array offsets used on a particular device.
// All maps below point into the cloned remote arrays. Keep remote offsets stable, append local additions.
function mergeCloudData(base,local,remote,formatSummary) {
  const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)
  const clone=structuredClone
  const uid=q=>q.syncId||q.bioId
  const out=clone(remote)
  const index=new Map(out.questions.map((q,i)=>[uid(q),i]))
  const mapQuestion=q=>{
    const id=uid(q)
    if(!id)throw Error('Missing question identity')
    if(!index.has(id)){
      index.set(id,out.questions.length)
      out.questions.push(clone(q))
    }
    return index.get(id)
  }
  const ids=local.questions.map(mapQuestion)
  const oldIds=base.questions.map(q=>index.get(uid(q)))
  const oldQuestions=new Map(base.questions.map(q=>[uid(q),q]))
  const fieldKeys=(a,b)=>new Set([...Object.keys(a||{}),...Object.keys(b||{})])
  function set(target,k,source){
    if(!Object.hasOwn(source,k)){delete target[k];return}
    // Copy own data only, including when a backup contains unusual field names.
    Object.defineProperty(target,k,{value:clone(source[k]),enumerable:true,configurable:true,writable:true})
  }
  function textValue(previous,mine,theirs){
    if(!mine||!theirs||theirs===previous||mine===theirs||typeof mine!=='string'||typeof theirs!=='string')return mine
    if(theirs.includes(mine))return theirs
    if(mine.includes(theirs))return mine
    return theirs+'\n\n'+mine
  }
  function overlay(previous,mine,theirs,fields=[]){
    const target=clone(theirs||{})
    for(const k of fieldKeys(previous,mine)){
      if(same(previous?.[k],mine[k]))continue
      if(fields.includes(k)&&mine[k]&&theirs?.[k])target[k]=textValue(previous?.[k],mine[k],theirs[k])
      else set(target,k,mine)
    }
    return target
  }
  // New attempts have an explicit ID. Keep deterministic keys for old backups.
  const attemptKey=a=>a.eventId||JSON.stringify([a.id,a.time,a.pick,a.response,a.ok])
  const attempts=out.attempts||[]
  const known=new Map(attempts.map((a,i)=>[attemptKey(a),i]))
  const previous=new Map((base.attempts||[]).map(a=>{
    const item={...a,id:oldIds[a.id]}
    return [attemptKey(item),item]
  }))
  const latest=new Map(),remoteMisses=new Set(),localTime=new Map(),added=new Map()
  for(const a of attempts){
    latest.set(a.id,Math.max(latest.get(a.id)||0,a.time))
    if(!a.ok&&!previous.has(attemptKey(a)))remoteMisses.add(a.id)
  }
  const attemptIds=(local.attempts||[]).map(a=>{
    const item={...a,id:ids[a.id]}, key=attemptKey(item)
    localTime.set(item.id,Math.max(localTime.get(item.id)||0,item.time))
    if(!known.has(key)){
      known.set(key,attempts.length)
      attempts.push(item)
      if(!item.ok)added.set(item.id,(added.get(item.id)||0)+1)
    }else if(!same(item,previous.get(key))){
      const pos=known.get(key)
      attempts[pos]=overlay(previous.get(key),item,attempts[pos],['reflection'])
    }
    return known.get(key)
  })
  const priorAttemptIds=[...previous.keys()].map(key=>known.get(key))
  if(attempts.length||local.attempts)out.attempts=attempts
  local.questions.forEach((q,i)=>{
    const prior=oldQuestions.get(uid(q))||{},j=ids[i],target=out.questions[j]
    if(j>=remote.questions.length)return
    if(added.has(j)&&q.book)target.book=true
    for(const k of fieldKeys(prior,q)){
      const byTime=['ok','stage','due'].includes(k)
      const newer=(localTime.get(j)||0)-(latest.get(j)||0)
      if(same(prior[k],q[k])&&!(byTime&&newer>0))continue
      if(byTime&&newer<0)continue
      if(k==='book'&&!q.book&&remoteMisses.has(j))continue
      if(k==='errors'){
        target.errors=Math.max(Number(q.errors)||0,(Number(target.errors)||0)+(added.get(j)||0))
      }else if(k==='tags'&&q.tags&&target.tags){
        target.tags=[...new Set([...target.tags.filter(t=>!prior.tags?.includes(t)||q.tags.includes(t)),...q.tags.filter(t=>!prior.tags?.includes(t))])]
      }else if(k==='memo'&&q.memo&&target.memo)target.memo=textValue(prior.memo,q.memo,target.memo)
      else set(target,k,q)
    }
  })
  // Remap both local and base before comparing. Papers, saved reports, parents and their
  // attempt IDs must agree even when two devices added different questions at the same index.
  function remap(r,questions=ids,answers=attemptIds){
    if(!r)return r
    const next=clone(r)
    if(r.items)next.items=r.items.map(i=>questions[i])
    if(r.attemptIds)next.attemptIds=r.attemptIds.map(i=>i==null?null:answers[i]??null)
    if(r.extraIds)next.extraIds=r.extraIds.map(i=>questions[i])
    if(r.parent)next.parent=remap(r.parent,questions,answers)
    return next
  }
  const mapped=doc=>doc===remote?(v=>v):doc===base?(v=>remap(v,oldIds,priorAttemptIds)):(v=>remap(v))
  function mergeList(key,identity,fields=[],map=false){
    if(!local[key]&&!base[key])return
    const keyed=doc=>new Map((doc[key]||[]).map(item=>{
      const value=map?mapped(doc)(item):item
      return [identity(value),value]
    }))
    const before=keyed(base), mine=keyed(local), result=keyed(remote)
    for(const [id,old] of before)if(!mine.has(id)&&same(old,result.get(id)))result.delete(id)
    for(const [id,value] of mine){
      if(same(before.get(id),value))continue
      result.set(id,result.has(id)?overlay(before.get(id),value,result.get(id),fields):clone(value))
    }
    out[key]=[...result.values()]
  }
  mergeList('cards',c=>JSON.stringify([c.bank,c.topic]),['note','steps','traps','source'])
  mergeList('saved',s=>s.entryId||s.name,[],true)

  const keyFor=r=>r?.runId||(r&&JSON.stringify([r.items,!!r.exam,r.at||null,r.order]))
  const finished=r=>r&&r.pos>=r.items.length
  const slots=['scores','attemptIds','times','picks','flags','eliminated','responses','paper','revealed']
  function mergeRun(before,mine,theirs){
    if(!mine||!theirs||keyFor(mine)!==keyFor(theirs)||!same(mine.items,theirs.items))return clone(mine)
    if(same(mine,before))return clone(theirs)
    if(same(theirs,before)||same(mine,theirs))return clone(mine)
    const merged=overlay(before,mine,theirs)
    merged.elapsed=Math.max(theirs.elapsed||0,mine.elapsed||0)
    for(const field of slots){
      if(!mine[field]&&!theirs[field]&&!before?.[field])continue
      const values=[...(theirs[field]||[])]
      mine.items.forEach((_,k)=>{
        const left=mine[field]?.[k],old=before?.[field]?.[k]
        const a=mine.attemptIds?.[k], b=theirs.attemptIds?.[k]
        const scored=mine.scores[k]!=null||theirs.scores[k]!=null
        if(field!=='flags'&&scored){
          const takeMine=theirs.scores[k]==null||mine.scores[k]!=null&&(attempts[a]?.time||0)>(attempts[b]?.time||0)
          if(takeMine&&left!=null)values[k]=left
        }else if((left??null)!==(old??null)){
          if(field==='responses')values[k]=textValue(old,left,values[k])??null
          else if(field==='eliminated'){
            const oldSet=old||'', newSet=left||'', remoteSet=values[k]||''
            values[k]=[...new Set([...remoteSet].filter(c=>!oldSet.includes(c)||newSet.includes(c))
              .concat([...newSet].filter(c=>!oldSet.includes(c))))].sort().join('')
          }else values[k]=left??null
        }
      })
      merged[field]=values
    }
    if(merged.eliminated)merged.eliminated=merged.eliminated.map((letters,k)=>
      letters&&[...letters].filter(c=>!merged.picks?.[k]?.includes(c)).join(''))
    if(finished(theirs)||finished(mine)){
      merged.pos=merged.items.length
      delete merged.deadline
    }
    merged.pick=merged.picks?.[merged.pos]||''
    if(theirs.extraIds||mine.extraIds)merged.extraIds=[...new Set([...(theirs.extraIds||[]),...(mine.extraIds||[])])]
    if(mine.parent&&theirs.parent)merged.parent=mergeRun(before?.parent,mine.parent,theirs.parent)
    return merged
  }
  const reports=doc=>new Map((doc.reports||[]).map(mapped(doc)).map(r=>[keyFor(r),r]))
  const oldReports=reports(base), myReports=reports(local), allReports=reports(remote)
  const taken=new Set([...allReports.values()].map(r=>r.no))
  // Report numbers back the history UI. Preserve existing remote numbers, then allocate
  // new numbers to local results even if both devices originally used the same number.
  const numberFor=new Map(), history=[...out.history].reverse()
  const ordered=[...myReports].sort((a,b)=>a[1].no-b[1].no)
  for(const [key,r] of ordered){
    const before=oldReports.get(key), other=allReports.get(key)
    const merged=other?mergeRun(before,r,other):clone(r)
    const no=other?.no||(!taken.has(r.no)&&r.no<=history.length?r.no:history.length+1)
    taken.add(no)
    numberFor.set(key,no)
    merged.no=no
    if(!other||!same(merged,other)){
      const label=local.history[local.history.length-r.no]
      history[no-1]=formatSummary&&other?formatSummary(merged,out.questions):label||''
    }
    allReports.set(key,merged)
  }
  if(!ordered.length&&!base.history.length&&!history.length&&local.history.length)history.push(...local.history.slice().reverse())
  function sessions(doc){
    const current=mapped(doc)(doc.run)
    const others=(doc.suspended||[]).map(mapped(doc))
    return {current,others,byKey:new Map([current,...others].filter(Boolean).map(r=>[keyFor(r),r]))}
  }
  const old=sessions(base),mine=sessions(local),other=sessions(remote)
  // One device can finish while the other is offline. Fold that device's later
  // per-question changes into the finished run without creating a second report.
  for(const [key,record] of allReports){
    const active=[mine.byKey.get(key),other.byKey.get(key)].find(r=>r&&!finished(r))
    const prior=old.byKey.get(key)
    if(!active||!prior||finished(active)||same(active,prior))continue
    const merged=mergeRun(prior,active,record)
    const {parent,returnY,extraIds,...next}=merged
    next.no=record.no
    next.at=record.at
    next.pos=record.items.length
    next.pick=''
    delete next.deadline
    allReports.set(key,next)
    if(formatSummary)history[next.no-1]=formatSummary(next,out.questions)
  }
  out.history=history.reverse()
  if(local.reports||remote.reports)out.reports=[...allReports.values()].sort((a,b)=>b.no-a.no)
  const changed=!same(mine.current,old.current)
  let current=changed?mine.current:other.current
  if(changed&&!current&&keyFor(other.current)!==keyFor(old.current))current=other.current
  function resolve(r){
    if(!r)return r
    const key=keyFor(r),a=mine.byKey.get(key),b=other.byKey.get(key)
    const merged=a&&b?mergeRun(old.byKey.get(key),a,b):clone(r)
    const record=allReports.get(key)
    if(record){
      const {parent,returnY}=merged
      return {...record,...(parent?{parent,returnY}:{}),no:numberFor.get(key)||record.no}
    }
    return merged
  }
  current=resolve(current)
  const paused=new Map()
  const active=new Set([keyFor(current),keyFor(current?.parent)])
  for(const r of [...mine.others,...other.others,other.current,mine.current]){
    if(!r)continue
    const key=keyFor(r)
    if(active.has(key)||paused.has(key)||allReports.has(key)&&!r.parent)continue
    const prior=old.byKey.get(key)
    if(prior&&(!mine.byKey.has(key)||!other.byKey.has(key))&&same(prior,r))continue
    const next=resolve(r)
    if(!finished(next)||next.parent)paused.set(key,next)
  }
  if(current||local.run!==undefined||remote.run!==undefined)out.run=current||null
  if(paused.size||remote.suspended||local.suspended)out.suspended=[...paused.values()]
  for(const k of fieldKeys(base,local)){
    if(['questions','attempts','run','reports','history','suspended','saved','cards'].includes(k)||same(local[k],base[k]))continue
    if(k==='reading'&&local.reading&&remote.reading&&!same(remote.reading,base.reading)){
      // The most recently opened volume and the last page of EACH volume
      // are independent. A later tab switch must not undo another device's page.
      const a=local.reading,b=remote.reading
      const recent=a.updated===b.updated?(a.volume>b.volume?a:b):(a.updated>b.updated?a:b)
      const times=r=>r.pageTimes||r.positions.map((_,i)=>r.volume===i?r.updated:0)
      const left=times(a),right=times(b)
      const positions=a.positions.map((n,i)=>{
        if(left[i]!==right[i])return left[i]>right[i]?n:b.positions[i]
        if(n===b.positions[i]||b.positions[i]===base.reading?.positions[i])return n
        if(n===base.reading?.positions[i])return b.positions[i]
        return Math.max(n,b.positions[i])
      })
      out.reading={...clone(recent),positions}
      if(a.pageTimes||b.pageTimes||!same(positions,recent.positions))
        out.reading.pageTimes=left.map((n,i)=>Math.max(n,right[i]))
      continue
    }
    set(out,k,local)
  }
  return out
}
