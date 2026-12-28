// Structure the scanner's exclusions for owner review. Nothing here is seed data.
const {scanText}=require('./scan-text.cjs')
const letters='ABCDEFGH'
module.exports=function prepareDrafts(rows,names,starts){
  const keys=new Set()
  return rows.map(([key,[page,source],matched])=>{
    const [chapter,part,group,kind,number]=key
    const sourceId='review:'+key.join('-')
    const sourcePages=[starts[0][chapter],page,matched?.[0]||starts[2][chapter]]
    if(keys.has(sourceId)||!names[chapter]||!sourcePages.every((v,i)=>Number.isInteger(v)&&v>0&&v<=[289,175,340][i]))throw Error('Invalid page metadata')
    keys.add(sourceId)
    const raw=source.normalize('NFKC').trim(),content=scanText(raw)
    const explanation=(matched?.[1]||'').normalize('NFKC').trim().replace(/^(?:【答案】|答案:)\s*/,'')
    const q={sourceId,sourcePages,bank:'生化通关 880',topic:names[chapter]+(part?' · '+(part+1):''),
      method:group+' · '+kind+' '+number,title:content,options:[],answer:'',why:'',note:'高分笔记第 '+sourcePages[0]+' 页起'}
    const checks=[]
    if(!matched)checks.push('缺少匹配解析')
    if(/如图|下图|图中|如下图|见图/.test(raw))checks.push('需看图')
    if(kind==='选择题'){
      const tokens=content.split(/(?<![A-Za-z])([A-H])[.、]\s*/)
      const labels=tokens.filter((_,i)=>i%2)
      const values=tokens.filter((_,i)=>i>0&&i%2===0).map(s=>s.trim())
      const sorted=[...labels].sort().join('')
      if(labels.length>=2&&sorted===letters.slice(0,labels.length)&&values.every(Boolean)){
        q.title=tokens[0].trim()
        q.options=[...sorted].map(c=>values[labels.indexOf(c)])
        if(labels.join('')!==sorted)checks.push('核对选项顺序')
      }else checks.push('选项不全')
      // Never derive a choice from prose. Only take standalone printed answer letters.
      const prefix=explanation.match(/^([A-H](?:[、, ]*[A-H])*)(?=[。；;\n]|$)/)?.[1]||''
      const picked=prefix.replace(/[、, ]/g,'')
      if(picked&&picked.length===new Set(picked).size&&[...picked].every(s=>letters.indexOf(s)<q.options.length)){
        q.answer=[...picked].sort().join('')
      }else if(matched)checks.push('核对答案')
      q.why=explanation
    }else if(kind==='判断题'){
      q.options=['正确','错误']
      q.answer=({'正确':'A','对':'A','√':'A','错误':'B','错':'B','×':'B'})[explanation.split(/[。\n]/)[0].trim()]||''
      if(!q.answer&&matched)checks.push('核对答案')
      q.why=explanation
    }else{
      q.type='简答题'
      q.reference=explanation
    }
    if(q.title.length<2)checks.push('题干不全')
    if(!checks.length)checks.push('已预填，待核对')
    return {q,raw,checks,matched:!!matched}
  })
}
