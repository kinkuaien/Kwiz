// Native code supplies a private message channel, targeted at the exact top-level origin.
(()=>{
  if(typeof render!=='function'||!document.getElementById('app')||window!==window.top)return false
  if(window.kwizAndroid)return true
  function attach(event){
    if(event.data!=='kwiz-bridge-v1'||event.ports.length!==1)return
    window.removeEventListener('message',attach)
    const port=event.ports[0]
    const send=(kind,data={})=>port.postMessage(JSON.stringify({kind,...data}))
    const root=document.documentElement
    let systemScheme='auto'
    port.onmessage=({data})=>{
      if(data==='dark'||data==='light'){
        systemScheme=data
        window.kwizAndroid.setTheme(window.kwizAndroid.preference)
      }else if(data==='keyboard-open'||data==='keyboard-closed'){
        root.toggleAttribute('data-native-ime',data==='keyboard-open')
      }
    }
    window.kwizAndroid={
      preference:root.dataset.theme||'auto',
      setTheme(value){
        this.preference=value
        const effective=value==='auto'?systemScheme:value
        if(root.dataset.theme!==effective)root.dataset.theme=effective
      },
      switchLibrary(){send('switch')},
      systemBack(){
        if($('readerDialog')?.open){$('readerDialog').close();return true}
        if($('accountDialog')?.open){$('closeAccount').click();return true}
        if($('sessionLock')?.open)return false
        if(modal.open){closeDialog();return true}
        if($('editForm')){$('cancelEditor').click();return true}
        if(page==='练习'&&document.body.classList.contains('focused')){exitStudy();return true}
        if(page==='首页')return false
        if(trail.enabled&&trail.at>0){history.back();return true}
        go('首页')
        return true
      }
    }
    const theme=()=>{
      const root=document.documentElement
      const artwork=root.dataset.uiStyle==='elegant'&&(document.body.dataset.page==='首页'||document.body.classList.contains('focused'))
      const dark=artwork||root.dataset.theme==='dark'||(root.dataset.theme!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches)
      send('theme',{dark,artwork})
    }
    const watch=new MutationObserver(theme)
    watch.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-ui-style']})
    watch.observe(document.body,{attributes:true,attributeFilter:['class','data-page']})
    matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme)
    theme()
    document.addEventListener('click',async event=>{
      const link=event.target.closest?.('a[download]')
      if(!link)return
      event.preventDefault()
      try{
        if(!['data:','blob:'].includes(link.protocol))throw Error()
        const file=await(await fetch(link.href)).blob()
        if(!file.size||file.size>64*1024*1024){notify('文件过大，请在网页版导出');return}
        send('begin',{name:link.download,size:file.size})
        const step=192*1024
        for(let start=0;start<file.size;start+=step){
          const chunk=await new Promise((resolve,reject)=>{
            const reader=new FileReader()
            reader.onload=()=>resolve(reader.result.split(',')[1])
            reader.onerror=reject
            reader.readAsDataURL(file.slice(start,start+step))
          })
          send('chunk',{data:chunk})
        }
        send('finish')
      }catch{send('cancel');notify('未能导出，请重试')}
    },true)
    send('ready')
  }
  window.addEventListener('message',attach)
  return true
})()
