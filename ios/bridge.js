if(location.protocol==='file:'||location.origin==='https://kwiz.example.invalid'){
document.addEventListener('click',async event=>{
  const a=event.target.closest?.('a[download]')
  if(!a) return
  event.preventDefault()
  try {
    let data
    if(a.href.startsWith('data:')) data=a.href.split(',')[1]
    else {
      const blob=await (await fetch(a.href)).blob()
      data=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result.split(',')[1])
        reader.onerror=reject
        reader.readAsDataURL(blob)
      })
    }
    window.webkit.messageHandlers.exportFile.postMessage({name:a.download,data})
  } catch {notify('导出失败，请重试')}
},true)

// SwiftUI extends the canvas to the window edges. Only controls need insets.
window.kwizInsets=values=>{
  const root=document.documentElement
  ;['top','right','bottom','left'].forEach((side,i)=>{
    root.style.setProperty('--ios-'+side,values[i]+'px')
  })
}
const edges=document.createElement('style')
edges.textContent=`
  :root { --top:var(--ios-top,env(safe-area-inset-top)); --bottom:var(--ios-bottom,env(safe-area-inset-bottom)); background:var(--bg) }
  body { padding-inline:var(--ios-left,env(safe-area-inset-left)) var(--ios-right,env(safe-area-inset-right)) }
  .manager .batch-bar { top:var(--top) }
  .site-header { padding-top:var(--top) }
  .focused main.shell { padding-top:calc(8px + var(--top)) }
  html { scroll-padding-top:calc(12px + var(--top)) }
  :root[data-ui-style="elegant"] body[data-page="首页"]:not(.focused)::before { display:none }
  :root[data-ui-style="elegant"] .elegant-entry { top:calc(12px + var(--top)) }
  :root:not([data-ui-style=elegant]) body::before { content:""; position:fixed; inset:0 0 auto; height:var(--top); background:var(--paper); z-index:20 }
  :root:not([data-ui-style=elegant]) body.focused::before { background:var(--bg) }
  dialog:not(#readerDialog) { max-height:min(88dvh,calc(100dvh - var(--top) - var(--bottom) - 20px)); top:var(--top); bottom:var(--bottom) }
  @media(max-width:850px) {
    .workbench { min-height:calc(100dvh - 88px - var(--top) - var(--bottom)) }
  }
  @media(min-width:701px) {
    .bar nav { padding-bottom:0 }
    .actions { padding-bottom:calc(16px + var(--bottom)) }
  }
`
document.head.append(edges)
function updateNativeTheme(){
  const root=document.documentElement,body=document.body
  const artwork=root.dataset.uiStyle==='elegant'&&(body.dataset.page==='首页'||body.classList.contains('focused'))
  window.webkit.messageHandlers.appearance.postMessage(artwork?'dark':root.dataset.theme||'auto')
}
const themeWatch=new MutationObserver(updateNativeTheme)
themeWatch.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-ui-style']})
themeWatch.observe(document.body,{attributes:true,attributeFilter:['class','data-page']})
updateNativeTheme()

// iOS 26+ owns a real liquid glass control. Older installs, compact landscape
// and ordinary browsers keep the HTML navigation working without a dependency.
const navigation=window.webkit.messageHandlers.kwizNav
if(navigation&&document.querySelector('#tabs')&&typeof displayTabs==='function'){
  const root=document.documentElement,nav=document.querySelector('#tabs')
  const compact=matchMedia('(max-width:700px)')
  const regular=matchMedia('(min-width:701px) and (min-height:520px)')
  let previous=''
  function presentation(){
    const rail=root.hasAttribute('data-tablet')&&regular.matches
    const selected=Array.from(nav.children).findIndex(button=>button.hasAttribute('aria-current'))
    const visible=(compact.matches||rail)&&!document.hidden&&!document.body.classList.contains('focused')&&
      !root.hasAttribute('data-software-keyboard')&&!document.querySelector('dialog[open]')&&
      (nav.children.length===5||nav.children.length===6)
    return {visible,rail,selected,count:nav.children.length,warm:root.dataset.uiStyle==='elegant'}
  }
  function publish(){
    const info=presentation()
    const key=JSON.stringify(info)
    if(key===previous)return
    try{
      navigation.postMessage(info)
      root.toggleAttribute('data-native-deck',info.visible)
      previous=key
    }catch{root.removeAttribute('data-native-deck')}
  }
  window.kwizSelectTab=index=>{
    if(!presentation().visible||!Number.isInteger(index)||index<0||index>=nav.children.length)return
    nav.children[index].click()
    publish()
  }
  const watch=new MutationObserver(publish)
  watch.observe(root,{attributes:true,attributeFilter:['data-ui-style','data-software-keyboard']})
  watch.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','aria-current','data-page']})
  watch.observe(nav,{childList:true})
  compact.addEventListener('change',publish)
  regular.addEventListener('change',publish)
  document.addEventListener('visibilitychange',publish)
  window.addEventListener('pageshow',()=>{previous='';publish()})
  publish()
}
// A first meaningful view can be ready before WKNavigationDelegate.didFinish.
// The controller independently checks the frame URL and requested library.
const pageReady=window.webkit.messageHandlers.kwizReady
if(pageReady&&typeof render==='function'){
  const content=document.getElementById('app')
  if(content?.childElementCount)pageReady.postMessage(true)
  else if(content){
    const first=new MutationObserver(()=>{
      if(content.childElementCount){first.disconnect();pageReady.postMessage(true)}
    })
    first.observe(content,{childList:true})
  }
}
}
