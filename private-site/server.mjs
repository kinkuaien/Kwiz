export default {
  async fetch(request,env) {
    const user=request.headers.get('oai-authenticated-user-id')
    if(!user) return new Response('请先登录',{status:401})
    const url=new URL(request.url)
    const headers={'Cache-Control':'no-store'}
    if(url.pathname==='/') return new Response(html,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}})
    if(url.pathname!=='/sync') return new Response(null,{status:404})
    const key='kwiz/'+encodeURIComponent(user)+'/backup.json'
    if(request.method==='GET'){
      const record=await env.BUCKET.get(key)
      if(!record) return new Response(null,{status:204,headers})
      if(request.headers.get("If-None-Match")===record.httpEtag)return new Response(null,{status:304,headers})
      return new Response(record.body,{headers:{...headers,'Content-Type':'application/json','ETag':record.httpEtag}})
    }
    if(request.method!=='PUT'||request.headers.get('Origin')!==url.origin||request.headers.get('X-Kwiz')!=='1')
      return new Response(null,{status:403})
    const version=request.headers.get('If-Match')
    if(!version) return new Response(null,{status:428})
    const onlyIf=new Headers(version==='new'?{'If-None-Match':'*'}:{'If-Match':version})
    const result=await env.BUCKET.put(key,request.body,{onlyIf})
    return new Response(null,result?{status:200,headers:{...headers,ETag:result.httpEtag}}:{status:412})
  }
}
