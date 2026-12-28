// Local progress stays synchronous. Portable JSON and in-memory records carry full images.
// Store large images before publishing their keys. Never replace an existing image in place.
const pictureStore=window.idbKeyval?.createStore('kwiz-pictures-v1','pictures')
const pictureRef=v=>typeof v==='string' && /^kwiz-img:[0-9a-f-]{36}$/.test(v)
let pictureKeys=new Map(), writingPictures=false, loadingPictures=false
const pictureLimit=128*1024

function storageRecord(data,keys) {
  if (!keys.size) return data
  return {...data,questions:data.questions.map(q=>{
    const ref=q.image && keys.get(q.image)
    return ref?{...q,image:ref}:q
  })}
}
function pictureStatus(text='') {
  const status=$('pictureStatus')
  status.textContent=text
  status.hidden=!text
  for (const element of [app,document.querySelector('.site-header'),$('warning')]) element.inert=!!text
}
async function loadPictures(data) {
  const refs=[...new Set(data.questions.map(q=>q.image).filter(pictureRef))]
  if (!refs.length) return
  loadingPictures=true
  pictureStatus('正在读取题图…')
  const loaded=new Map()
  try {
    if (pictureStore) {
      const values=await idbKeyval.getMany(refs,pictureStore)
      refs.forEach((ref,i)=>{
        if (!isImage(values[i])) return
        loaded.set(ref,values[i])
        pictureKeys.set(values[i],ref)
      })
    }
  } catch { /* A blocked database must not replace the original record. */ }
  let missing=0
  for (const q of data.questions) {
    if (!pictureRef(q.image)) continue
    if (loaded.has(q.image)) q.image=loaded.get(q.image)
    else {
      delete q.image
      q.missingImage=true
      missing++
    }
  }
  if (missing) readError=missing+' 道题的本地图片无法读取，已暂停保存并保留原始记录。请重试或从完整备份恢复。'
  loadingPictures=false
  pictureStatus()
}
function discardPictures(keys) {
  if (pictureStore && keys.length) {
    // Only remove keys allocated by this operation or made obsolete by a successful replacement.
    idbKeyval.delMany(keys,pictureStore).catch(()=>{})
  }
}
async function persistLibrary(data,replace=false) {
  if (writingPictures || loadingPictures) return false
  const images=data.questions.filter(q=>q.image).map(q=>q.image)
  const large=images.reduce((sum,v)=>sum+v.length,0)>pictureLimit
  const keys=new Map(), additions=[]
  for (const image of new Set(images)) {
    if (pictureKeys.has(image)) keys.set(image,pictureKeys.get(image))
    else if (large && pictureStore && window.crypto?.randomUUID) additions.push(['kwiz-img:'+crypto.randomUUID(),image])
  }
  if (additions.length) {
    writingPictures=true
    pictureStatus('正在保存 '+additions.length+' 张题图…')
    try {
      await idbKeyval.setMany(additions,pictureStore)
      for (const [key,value] of additions) keys.set(value,key)
    } catch {
      // Inline storage can still work in private browsing or if IndexedDB is disabled.
      additions.length=0
    } finally {
      writingPictures=false
      pictureStatus()
    }
  }
  if (!persist(data,replace,keys)) {
    discardPictures(additions.map(entry=>entry[0]))
    return false
  }
  const obsolete=[...pictureKeys].filter(([image])=>!keys.has(image)).map(entry=>entry[1])
  pictureKeys=keys
  discardPictures(obsolete)
  return true
}
function storageInfo() {
  const pictures=Q.filter(q=>q.image).length
  const missing=Q.filter(q=>q.missingImage).length
  const size=pictureKeys.size?[...pictureKeys.keys()].reduce((n,s)=>n+Math.floor((s.length-s.indexOf(',')-1)*3/4),0):0
  const count=pictureKeys.size
  return `<div class="storage-info">
    <span>本地记录约 ${Math.ceil((lastSaved?.length||0)/1024).toLocaleString()} KB</span>
    <span>${pictures} 道带图题</span>
    ${count?`<span>单独存放 ${count} 张图，约 ${(size/1048576).toFixed(1)} MB</span>`:''}</div>
    ${missing?`<p class="callout">有 ${missing} 道题缺图，只能导出目前可读的内容。请保留以前的完整备份。</p>`:''}`
}
