const fs=require('node:fs')
const read=file=>fs.readFileSync(file,'utf8')
const html=read('../dist/Kwiz.html').replace('<h1>备份与恢复</h1>',`<h1>备份与恢复</h1>
<section class="panel"><h2>私人云同步</h2><p>整库同步，换设备前上传，换设备后读取。请先备份本机进度。</p>
<button class="primary" onclick="syncKwiz(true)">上传本机</button> <button onclick="syncKwiz(false)">读取云端</button>
<p role="status" id="syncMessage"></p></section>`).replace('</body>',()=>'<script>'+read('client.js')+'</script></body>')
fs.writeFileSync('worker/index.js',read('server.mjs')+'\nconst html='+JSON.stringify(html)+'\n')
