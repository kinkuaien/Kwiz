const fs=require('fs')
const dir='dist/Bio/'
for(const [i,n] of [289,175,340].entries())for(let p=1;p<=n;p++)fs.statSync(dir+'pages/'+i+'-'+p+'.jpg')
const marker='<div class="section-head"><h2>我的题库'
const html=fs.readFileSync('dist/Kwiz.html','utf8')
if(!html.includes(marker))throw Error('首页入口已变更')
fs.writeFileSync(dir+'Kwiz.html',html.replace(marker,'<button style="width:100%;margin-top:12px" class="primary" onclick="openBio()">生化 880 题 · 知识点与解析</button>'+marker).replace('</body>',()=>'<script>'+fs.readFileSync('scripts/bio.js','utf8')+'</script></body>'))
