// Read ordinary XLSX archives from their central directory (including data descriptors).
async function workbookGrid(file){
 const bytes=await file.arrayBuffer(), view=new DataView(bytes)
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 let end=view.byteLength-22
 while(end>=0&&u32(end)!==0x06054b50)end--
 if(end<0)throw Error('无效的 XLSX 文件')
 const files=new Map(),decoder=new TextDecoder()
 let p=u32(end+16)
 for(let n=u16(end+10);n;n--){
  const len=u16(p+28),name=decoder.decode(bytes.slice(p+46,p+46+len))
  const offset=u32(p+42),start=offset+30+u16(offset+26)+u16(offset+28)
  files.set(name,{start,size:u32(p+20),method:u16(p+10)})
  p+=46+len+u16(p+30)+u16(p+32)
 }
 async function xml(name){
  const {start,size,method}=files.get(name)
  let data=bytes.slice(start,start+size)
  if(method===8)data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()
  return new DOMParser().parseFromString(decoder.decode(data),'application/xml')
 }
 const nodes=(root,tag)=>Array.from(root.getElementsByTagNameNS('*',tag))
 const strings=files.has('xl/sharedStrings.xml')?nodes(await xml('xl/sharedStrings.xml'),'si').map(s=>s.textContent):[]
 const first=nodes(await xml('xl/workbook.xml'),'sheet')[0].getAttribute('r:id')
 const path=nodes(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(r=>r.getAttribute('Id')===first).getAttribute('Target')
 const sheet=await xml(path.startsWith('/')?path.slice(1):'xl/'+path)
 return nodes(sheet,'row').map(row=>{
  const values=[]
  for(const c of nodes(row,'c')){
   const col=c.getAttribute('r').match(/^[A-Z]+/)[0]
   const index=[...col].reduce((v,x)=>v*26+x.charCodeAt(0)-64,0)-1
   const value=nodes(c,'v')[0]?.textContent||''
   values[index]=c.getAttribute('t')==='s'?strings[+value]:c.getAttribute('t')==='inlineStr'?c.textContent:value
  }
  values.line=Number(row.getAttribute('r'))
  return values
 })
}
function csvGrid(text,separator=','){
 const grid=[]
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 let row=[],field='',quoted=false,line=1
 row.line=line
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){field+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&c===separator){row.push(field);field=''}
  else if(!quoted&&c==='\n'){row.push(field);grid.push(row);row=[];field='';row.line=line+1}
  else field+=c
  if(c==='\n')line++
 }
 if(quoted)throw Error('CSV 引号未闭合')
 if(field||row.length){row.push(field);grid.push(row)}
 return grid
}
function tableRows(grid){
 const [header=[],...rows]=grid.filter(row=>row.some(v=>v?.trim()))
 const keys=header.map(x=>x.trim())
 if(!['题库','知识点','题干'].every(k=>keys.includes(k)) ||
    !(['A','B','答案'].every(k=>keys.includes(k)) || ['题型','参考答案'].every(k=>keys.includes(k))))throw Error('请按照模板填写首行列名')
 return rows.map((row,i)=>{
  const get=k=>(row[keys.indexOf(k)]||'').trim()
  const options=[...'ABCDEFGH'].map(get)
  while(options.length&&!options.at(-1))options.pop()
  return {line:row.line||i+2,bank:get('题库'),topic:get('知识点'),title:get('题干'),options,
   type:get('题型'),method:get('考法'),reference:get('参考答案'),answer:get('答案'),why:get('解析'),note:get('知识笔记')}
 })
}
