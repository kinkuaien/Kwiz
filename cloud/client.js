async function syncKwiz(upload) {
  const label=$('syncMessage')
  if(readError||stale||unsaved||writingPictures||Q.some(q=>q.missingImage)) {
    label.textContent='请先处理本地存储提示。'
    return
  }
  const version=localStorage.getItem('kwiz-cloud-version')||'new'
  const snapshot=lastSaved
  try {
    label.textContent='正在连接…'
    if(upload){
      if(!confirm('将本机完整题库、题图和学习记录上传到私人空间？')) {label.textContent='已取消';return}
      const res=await fetch('/sync',{method:'PUT',headers:{'If-Match':version,'X-Kwiz':'1','Content-Type':'application/json'},body:JSON.stringify({kwiz:1,data:db})})
      if(res.status===412){label.textContent='云端已有更新。请先下载本机备份，再读取云端。';return}
      if(!res.ok||!res.headers.get('ETag')) throw Error()
      localStorage.setItem('kwiz-cloud-version',res.headers.get('ETag'))
      label.textContent='已上传。换设备后请选择读取云端。'
    }else{
      const res=await fetch('/sync',{cache:'no-store'})
      if(res.status===204){label.textContent='云端还没有记录，请从原设备上传。';return}
      if(!res.ok||!res.headers.get('ETag')) throw Error()
      const backup=await res.json()
      if(backup.kwiz!==1||!validData(backup.data)||lastSaved!==snapshot||!label.isConnected) throw Error()
      if(!confirm('云端共 '+backup.data.questions.length+' 题（含归档和旧版）。读取会替换本机进度，未上传的修改会丢失。确认已备份并继续？')){label.textContent='已取消';return}
      if(!await persistLibrary(backup.data,true)) throw Error()
      localStorage.setItem('kwiz-cloud-version',res.headers.get('ETag'))
      rememberPractice(false)
      location.reload()
    }
  }catch{label.textContent='同步未确认成功，请检查登录、网络和存储。'}
}
