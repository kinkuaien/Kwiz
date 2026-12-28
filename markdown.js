const pdfPrompt = `请将我上传的 PDF 练习册整理为 Kwiz 可导入的 UTF-8 Markdown 文件，提供 .md 文件下载。先核对章节、原题号与书末答案和解析的对应关系。逐题保留题干、选项、公式和原解析，保持选项顺序。只输出以下结构，文件内不用代码围栏或分隔线。

# 练习册名称
## 知识点名称
### 1. 题干
考法：原书列出的具体考法，没有则省略本行
A. 选项内容
B. 选项内容
C. 选项内容
D. 选项内容
答案：AC
解析：原书解析
知识笔记：该知识点的原书摘要

文件开头写一次一级标题，知识点变化时另起二级标题，每道题用三级标题，保留原题号。题干、选项和解析可跨行。选项从 A 起连续编号，最多 H，每项另起一行。单选答案写一个字母，多选连写。判断题统一改为 A. 正确、B. 错误，并转换答案。简答题和计算题不写选项与字母答案，题干后另起两行，分别写“题型：简答题”或“题型：计算题”和“参考答案：原书答案”。公式使用 $…$ 或 $$…$$。解析和知识笔记缺失时省略对应字段。答案缺失、图表不可转写或识别存疑时，将原页码和题号列在文件外的待核对清单中，勿猜测答案。最后在文件外报告各章已整理题数和待核对题数。`

function markdownRows(text){
 const rows=[]
 let bank='',topic='',q,field
 for(const [i,raw] of text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).entries()){
  const line=raw.trim()
  if(!line||/^```(?:markdown|md)?$/i.test(line))continue
  const heading=line.match(/^(#{1,3})\s+(.+)$/)
  if(heading){
   const [,level,value]=heading
   if(level==='#'){bank=value;topic='';q=null}
   else if(level==='##'){topic=value;q=null}
   else{
    q={line:i+1,bank,topic,title:value.replace(/^(?:第\s*\d+\s*题[：:.、]?|\d+[.、．](?!\d))\s*/,''),options:[],answer:'',why:'',note:''}
    field='title'
    rows.push(q)
   }
   continue
  }
  if(!q)throw Error('第 '+(i+1)+' 行缺少题目标题，请参考 Markdown 示例')
  const meta=line.replace(/\*\*/g,'').match(/^(?:【)?(题型|考法|参考答案|答案|正确答案|解析|答案解析|知识笔记)(?:】[：:]?|[：:])\s*(.*)$/)
  const option=line.match(/^(?:[-*+]\s+)?([A-H])[.．、:：)）]\s*(.*)$/i)
  if(meta){
   if(meta[1]==='题型'){q.type=meta[2];continue}
   if(meta[1]==='考法'){q.method=meta[2];continue}
   field=meta[1]==='知识笔记'?'note':meta[1].endsWith('解析')?'why':
     /^(简答|计算)题?$/.test(q.type)||meta[1]==='参考答案'&&!q.options.length?'reference':'answer'
   if(field==='answer'&&q.answer)q.invalid='存在多个答案字段，请核对'
   q[field]=field==='answer'?meta[2].toUpperCase().replace(/[，,、\s]/g,''):meta[2]
  }else if(option&&field!=='why'&&field!=='note'&&field!=='reference'){
   const k=ABC.indexOf(option[1].toUpperCase())
   if(k!==q.options.length||field==='answer')q.invalid='选项编号或顺序有误，请核对'
   while(q.options.length<k)q.options.push('')
   if(k<q.options.length)q.invalid='选项编号重复或顺序有误，请核对'
   q.options[k]=q.options[k]?q.options[k]+'\n'+option[2]:option[2]
   q.lastOption=k
   field='option'
  }else if(field==='option')q.options[q.lastOption]+='\n'+line
  else q[field]+='\n'+line
 }
 if(!rows.length)throw Error('请用 ### 开始每一道题')
 return rows
}
