// The web navigation and native overlay both activate the existing tab buttons.
// Keep the buttons in place so focus and the sliding highlight survive re-renders.
function displayTabs(items,tab){
  const nav=$('tabs')
  if(nav.children.length!==items.length){
    nav.replaceChildren(...items.map(([name,symbol])=>{
      const button=document.createElement('button')
      button.type='button'
      button.innerHTML=icon(symbol,19)+'<span>'+esc(name)+'</span>'
      button.onclick=()=>name==='设置'?openSettings():go(name)
      return button
    }))
    nav.style.setProperty('--tab-count',String(items.length))
  }
  const index=items.findIndex(([name])=>name===tab)
  nav.style.setProperty('--tab-index',String(Math.max(0,index)))
  for(const [i,button] of [...nav.children].entries()){
    if(index===i)button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  }
}
;(()=>{
  const nav=$('tabs')
  const mobile=matchMedia('(max-width:700px)')
  const sidebar=matchMedia('(min-width:701px) and (min-height:520px)')
  let slide,swallow
  function reset(){
    if(slide&&nav.hasPointerCapture(slide.id))nav.releasePointerCapture(slide.id)
    slide=null
    nav.classList.remove('sliding')
    nav.style.removeProperty('--preview-at')
    nav.querySelector('[data-preview]')?.removeAttribute('data-preview')
  }
  function aim(event){
    const first=nav.firstElementChild?.getBoundingClientRect()
    if(!first?.width)return
    const offset=slide.vertical?(event.clientY-first.top)/first.height:(event.clientX-first.left)/first.width
    const at=Math.min(nav.children.length-1,Math.max(0,offset-.5))
    const i=Math.round(at)
    nav.style.setProperty('--preview-at',at.toFixed(3))
    if(i!==slide.index){
      nav.querySelector('[data-preview]')?.removeAttribute('data-preview')
      nav.children[i].dataset.preview=''
      slide.index=i
    }
  }
  nav.addEventListener('pointerdown',e=>{
    const vertical=tabletMode&&sidebar.matches
    if((!mobile.matches&&!vertical)||!e.isPrimary||e.button!==0||!e.target.closest('button'))return
    clearTimeout(swallow)
    swallow=undefined
    slide={id:e.pointerId,x:e.clientX,y:e.clientY,vertical}
  })
  nav.addEventListener('pointermove',e=>{
    if(slide?.id!==e.pointerId)return
    if(slide.index===undefined){
      const x=Math.abs(e.clientX-slide.x),y=Math.abs(e.clientY-slide.y)
      const [along,across]=slide.vertical?[y,x]:[x,y]
      if(across>8&&across>along)return reset()
      if(along<8)return
      nav.setPointerCapture(e.pointerId)
      nav.classList.add('sliding')
    }
    aim(e)
  })
  nav.addEventListener('pointerup',e=>{
    if(slide?.id!==e.pointerId)return
    if(slide.index===undefined)return reset()
    aim(e)
    const target=nav.children[slide.index],rect=nav.getBoundingClientRect()
    const inside=e.clientY>=rect.top-22&&e.clientY<=rect.bottom+22&&e.clientX>=rect.left-22&&e.clientX<=rect.right+22
    reset()
    swallow=setTimeout(()=>{swallow=undefined},400)
    if(inside)target?.click()
  })
  nav.addEventListener('click',e=>{
    if(swallow&&e.detail>0){e.preventDefault();e.stopImmediatePropagation()}
  },true)
  for(const type of ['pointercancel','lostpointercapture'])nav.addEventListener(type,reset)
  mobile.addEventListener('change',reset)
  sidebar.addEventListener('change',reset)
  // Avoid floating over an on-screen keyboard but keep hardware keyboard navigation.
  const viewport=window.visualViewport
  function keyboard(){
    const editing=document.activeElement?.matches('input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]')
    const short=!!viewport&&viewport.height*viewport.scale<innerHeight-100
    document.documentElement.toggleAttribute('data-software-keyboard',!!(editing&&short))
  }
  viewport?.addEventListener('resize',keyboard)
  window.addEventListener('focusin',keyboard)
  window.addEventListener('focusout',()=>requestAnimationFrame(keyboard))
})()
