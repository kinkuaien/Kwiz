window.openBio = function(){
 const host=document.createElement('div')
 document.body.append(host)
 const root=host.attachShadow({mode:'open'})
 const names='绪论 氨基酸与蛋白质 蛋白质结构 蛋白质功能 蛋白质性质与鉴定 酶催化 酶动力学 酶调节 糖类 脂质与生物膜 核酸结构 核酸性质 维生素 激素 代谢总论 生物能学 糖酵解 柠檬酸循环 氧化磷酸化 20–21·戊糖磷酸与糖异生 糖原代谢 光合作用 脂质代谢 氨基酸降解 氨基酸合成 核苷酸代谢 代谢调控 基因与染色体 DNA复制与修复 DNA重组 RNA合成 蛋白质合成 基因表达调节 基因工程 基因组学'.split(' ')
 const starts=[
 [3,5,21,30,38,45,52,61,70,83,94,107,117,124,128,132,135,146,155,166,178,185,188,204,215,221,232,236,242,252,257,267,275,281,287],
 [3,4,11,16,21,27,32,39,43,51,59,67,71,74,76,78,80,85,90,95,101,105,106,118,125,127,132,135,138,142,145,154,165,170,172],
 [1,6,17,27,35,46,56,67,77,90,106,124,133,140,145,148,152,163,174,185,195,202,204,229,242,246,255,261,267,278,282,300,323,331,338]]
 const sizes=[289,175,340]
 const key='kwiz.bio.v1'
 let {tab,positions}=JSON.parse(localStorage.getItem(key)||'null')||{tab:1,positions:[5,4,6]}
 root.innerHTML=`<style>
 dialog{border:none;padding:0;width:100%;max-width:1100px;height:100dvh;max-height:100dvh;color:var(--text,#182338);background:var(--bg,white)}
 dialog[open]{display:flex;flex-direction:column}
 header,footer,nav{display:flex;gap:5px;padding:5px 9px;align-items:center}
 header{padding-top:calc(6px + var(--top,0px))}
 footer{padding-bottom:calc(6px + var(--bottom,0px))}
 select,button,input{font:inherit;font-size:15px;border:none;border-radius:10px;background:#edf2fc;color:#233760;min-height:42px;text-align:center}
 button,select{flex:1;min-width:0;cursor:pointer}
 header button{flex:0 0 56px}
 button[aria-pressed=true]{background:#3259dc;color:white}
 button:disabled{opacity:.4}
 section{overflow:auto;flex:1;background:#cdd5e3;overscroll-behavior:contain}
 img{display:block;width:100%;margin:auto}
 input{width:46px;font-size:16px}
 small{text-align:center}
 </style><dialog aria-label="生化通关"><header><select aria-label="专题">${names.map((n,i)=>'<option>'+(i===19?'':(i+1+(i>19))+' · ')+n+'</option>').join('')}</select><button>关闭</button></header>
 <nav><button>知识点</button><button>880 题</button><button>解析</button></nav>
 <small></small><section><img alt="资料原页"></section>
 <footer><button>上页</button><input aria-label="页码" inputmode="numeric"><span></span><button>下页</button><button>放大</button></footer></dialog>`
 const get=s=>root.querySelector(s)
 const dialog=get('dialog'),menu=get('select'),img=get('img'),field=get('input')
 const [prev,next,zoom]=root.querySelectorAll('footer button')
 const topic=()=>Math.max(0,starts[tab].findLastIndex(x=>x<=positions[tab]))
 function render(){
  const p=positions[tab]
  menu.selectedIndex=topic()
  root.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',i===tab))
  get('small').textContent=tab===2&&!topic()?'解析从专题 2 开始，前 5 页为卷首资料':''
  img.src='pages/'+tab+'-'+p+'.jpg'
  get('section').scrollTo(0,0)
  field.value=p
  get('span').textContent='/ '+sizes[tab]
  prev.disabled=p===1
  next.disabled=p===sizes[tab]
  localStorage.setItem(key,JSON.stringify({tab,positions}))
 }
 function move(p){
  const old=topic()
  if(Number.isInteger(p)&&p>=1&&p<=sizes[tab])positions[tab]=p
  if(old!==topic())positions=starts.map((a,i)=>i===tab?positions[i]:a[topic()])
  render()
 }
 menu.onchange=()=>{positions=starts.map(a=>a[menu.selectedIndex]);render()}
 root.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{tab=i;render()})
 prev.onclick=()=>move(positions[tab]-1)
 next.onclick=()=>move(positions[tab]+1)
 field.onchange=()=>move(Number(field.value))
 field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
 zoom.onclick=()=>{img.style.width=img.style.width==='200%'?'100%':'200%';zoom.textContent=img.style.width==='200%'?'还原':'放大'}
 get('header button').onclick=()=>dialog.close()
 dialog.onclose=()=>host.remove()
 dialog.showModal()
 render()
}
