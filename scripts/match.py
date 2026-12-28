from pathlib import Path
import re,json,sys,collections,unicodedata
base=Path('dist/Bio')
if len(sys.argv)>1:
 import pymupdf
 with pymupdf.open(sys.argv[1]) as d:(base/'answers.txt').write_text('\f'.join(p.get_text() for p in d))
names=Path('scripts/bio.js').read_text().split("const names='")[1].split("'")[0].split()
starts=json.loads(Path('scripts/bio.js').read_text().split('const starts=')[1].split('const sizes')[0])
def parse(pages,idx):
 extras={1:[47,50,55,57,62,110,112,116,150,152,157,159,163,167],2:[83,88,96,100,113,213,217,225,291,297,306,310,318,326]}
 data={}; key=None;group='';kind='';dup=set()
 for p,raw in pages:
  if p in starts[idx] or p in extras[idx]:topic=sum(x<=p for x in starts[idx])-1;part=sum(starts[idx][topic]<x<=p for x in extras[idx]);group='';kind='';key=None
  for line in raw.splitlines():
   s=unicodedata.normalize('NFKC',line).strip()
   if not s or re.search('求臻生物|精准带学|学员使用|侵权|发律责任|第.*页共|^注意|翻印|本章答案|扫码|二维码|^专题[0-9]',s):continue
   m=re.search('刷(入门|通关|真题)',s[:8])
   if m:
    group=m[1];key=None;kind='';continue
   m=re.search('^[一二三四五六1234][、. ]+?(?:单项)?(选择题|判断题|填空题|大题|名词解释|考研小题|考研大题)',s.replace('判读题','判断题'))
   if m:
    kind=m[1];key=None
    if kind in ('考研小题','考研大题','名词解释'):group='真题'
    elif kind=='判断题' or kind=='填空题' and s[0]=='三':group='通关'
    elif kind=='填空题' and s[0]=='二':group='入门'
    continue
   if not kind:continue
   m=re.match(r'^(\d{1,2})[.、]\s*(.*)',s)
   if m:
    key=(topic,part,group,kind,int(m[1]))
    if key in data:dup.add(key)
    data[key]=[p,m[2]]
   elif key:data[key][1]+='\n'+s
 return {k:v for k,v in data.items() if k not in dup}
qs=parse([(i,(base/f'ocr/{i}.txt').read_text()) for i in range(4,174)],1)
ans=parse(enumerate((base/'answers.txt').read_text().split('\f')[5:],6),2)
out=[];skip=[]
for k,(p,title) in qs.items():
 t,part,g,kind,n=k
 ap,a=ans.get(k,(0,''))
 if re.search('如图|下图|图中|如下图|见图',title) or not a or not g or len(title)<2:skip.append(k);continue
 q=dict(bank='生化通关 880',topic=names[t]+(f' · {part+1}' if part else ''),method=f'{g} · {kind} {n}',title=title,options=[],answer='',bioId='-'.join(map(str,k)),note=f'高分笔记第 {starts[0][t]} 页起 · 题册第 {p} 页 · 解析第 {ap} 页。扫描识别，请核对原文。')
 a=re.sub(r'^(?:【答案】|答案:)\s*','',a)
 if kind in ('选择题','判断题'):
  letter=a.split('\n')[0].strip().strip('。')
  if kind=='判断题':
   options=['正确','错误'];letter={'√':'A','×':'B','对':'A','错':'B','正确':'A','错误':'B'}.get(letter.split('。')[0],'')
  else:
   parts=re.split(r'(?<![A-Za-z])([A-H])[.、]\s*',title)
   options=[v.strip() for v in parts[2::2]]
   q['title']=parts[0].strip()
   if ''.join(parts[1::2])!='ABCDEFGH'[:len(options)]:letter=''
   letter=re.sub('[,、 ]','',letter)
  if not letter or len(options)<2 or not all(options) or not set(letter)<=set('ABCDEFGH'[:len(options)]) or len(set(letter))!=len(letter) or not q['title']:
   skip.append(k);continue
  q.update(options=options,answer=''.join(sorted(letter)),why=a,type='多选题' if len(letter)>1 else '判断题' if kind=='判断题' else '单选题')
 else:q.update(type='简答题',reference=a,why='')
 out.append(q)
print(len(qs),len(ans),len(out),collections.Counter(q['type'] for q in out),len(set(q['topic'] for q in out)))
(base/'bank.json').write_text(json.dumps(out,ensure_ascii=False))
(base/'review.json').write_text(json.dumps([[k,qs[k],ans.get(k)] for k in skip],ensure_ascii=False))
