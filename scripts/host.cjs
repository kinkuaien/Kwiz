// Build-time insertion points. Do not couple account identity to visible UI text.
const fs=require('node:fs')
const path=require('node:path')
const {scanText}=require('./scan-text.cjs')
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8')
function inject(source,marker,value){
  const pieces=source.split(marker)
  if(pieces.length!==2)throw Error('Expected one Kwiz marker: '+marker)
  return pieces.join(value)
}
function hosted(mode){
  if(!['private','member','guest'].includes(mode))throw Error('Invalid host')
  let source=inject(read('dist/Kwiz.html'),'data-host="local" data-account=""',
    `data-host="${mode}" data-account="${mode==='member'?'__KWIZ_USER__':''}"`)
  if(mode!=='guest'){
    if(process.env.KWIZ_INCLUDE_COURSE==='1'){
    const start='// KWIZ:SEED:START', end='// KWIZ:SEED:END'
    const first=source.indexOf(start), last=source.indexOf(end)
    if(first<0||last<=first||first!==source.lastIndexOf(start)||last!==source.lastIndexOf(end))throw Error('Seed boundaries')
    const questions=JSON.parse(read('dist/Bio/bank.json'))
    for(const q of questions){q.title=scanText(q.title);q.options=q.options.map(scanText)}
    if(!questions.length||questions.some(q=>!q.bioId)||new Set(questions.map(q=>q.bioId)).size!==questions.length)
      throw Error('Private catalogue requires unique IDs')
    source=source.slice(0,first)+'const seed='+JSON.stringify(questions).replaceAll('<','\\u003c')+';\n'+source.slice(last+end.length)
    }else source=inject(source,"// KWIZ:SEED:END","seed.forEach((q,i)=>q.bioId='sample-'+i)\n"+"// KWIZ:SEED:END")
    source=inject(source,'<!-- KWIZ:SYNC -->','<script>\n'+read('private-site/merge.js')+'\n'+read('private-site/client.js')+'\n</script>')
  }
  if(mode!=='private')source=inject(source,'<!-- KWIZ:ACCOUNT -->',read('independent/account.html'))
  return source
}
module.exports={hosted,read}
