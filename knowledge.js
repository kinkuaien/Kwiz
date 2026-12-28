// A card belongs to a bank and topic. Existing per-question notes remain readable.
const topicKey = q => JSON.stringify([q.bank,q.topic])
const hasModalDraft = () => modal.open && !!modal.querySelector('[data-changed="1"]')
let topicGroups=[]

// The scan label ends with the printed question number. Keep it for lookup,
// but group only catalogue entries by their section and printed exercise type.
function printedSection(q) {
  if(!q?.bioId&&!q?.sourceId)return ''
  return q.method?.match(/^((?:入门|通关|真题) · (?:选择题|判断题|填空题|大题|名词解释|考研小题|考研大题)) \d+$/)?.[1]||''
}
function practiceGroup(q){return printedSection(q)||q.method||''}
function collectTopics(bankName='', topicName='') {
  const cards=new Map((db.cards||[]).map(card=>[topicKey(card),card]))
  const groups=new Map()
  for (let i=0;i<Q.length;i++) {
    const q=Q[i]
    if (!active(q) || bankName && bankName!==q.bank || topicName && topicName!==q.topic) continue
    const key=topicKey(q)
    if (!groups.has(key)) groups.set(key,{q,items:[],methods:new Map(),card:cards.get(key),text:'',wrong:[]})
    const group=groups.get(key)
    group.items.push(i)
    if (q.book) group.wrong.push(i)
    const method=practiceGroup(q)
    if (method) {
      if (!group.methods.has(method)) group.methods.set(method,[])
      group.methods.get(method).push(i)
    }
    if (!group.text && q.note) group.text=q.note
  }
  for (const group of groups.values()) {
    const {q,text,items}=group
    if (!group.card) {
      const demo=!seed[0]?.bioId && items.some(i=>same(seed[0],Q[i]) && seed[0].title===Q[i].title)
      const chapter=q.bioId&&text.match(/^高分笔记第\s*\d+\s*页起/)
      group.card={bank:q.bank,topic:q.topic,note:chapter?.[0]||text,steps:'',traps:'',source:''}
      if (demo) Object.assign(group.card,{
        steps:'将 ABC 与 AbC 配对，再将 abc 与 aBc 配对。\n逐位比较每对字母，找到发生变化的位点。\n两组都只有 B 位点发生变化，因此 B 在中间。',
        traps:'比较亲本型和对应的双交换型。先配对，再判断位置。',
        source:'Kwiz 遗传学示例 · 判断中间基因'
      })
    }
  }
  return groups
}
function knowledge() {
  app.innerHTML=`<div class="row between page-head"><h1>知识库</h1><div class="row source-tools">${window.kwizProof?.entry()||''}${window.kwizReader?.entry()||''}</div></div><div class="filters knowledge-filter">
    <select aria-label="题库" onchange="topicBank=this.value;listTopics(0)"><option value="">全部题库</option>${set(banks(),topicBank)}</select>
    ${searchBox('搜索知识点、考法或笔记',topicSearch,'topicSearch=this.value;listTopics(0)')}</div>
    <div id="topics"></div>`
  listTopics(topicPage)
}
function listTopics(index) {
  const terms=searchTerms(topicSearch)
  topicGroups=[...collectTopics(topicBank).values()].filter(({card,methods})=>{
    const haystack=normalizedSearch([card.bank,card.topic,...methods.keys(),card.note,card.steps,card.traps,card.source].join(' '))
    return terms.every(term=>haystack.includes(term))
  })
  const size=12
  topicPage=Math.min(index,Math.max(0,Math.ceil(topicGroups.length/size)-1))
  const startAt=topicPage*size
  $('topics').innerHTML=`<div class="topic-grid">${topicGroups.slice(startAt,startAt+size).map(({q,items,methods,card,wrong},k)=>{
    const id=startAt+k
    const summary=card.note || card.steps || card.traps
    const done=items.filter(i=>Q[i].ok!=null).length
    const first=items.find(i=>Q[i].bioId||Q[i].sourceId)
    return `<section class="panel topic"><div class="row between"><small>${esc(q.bank)}</small>
      <small>${methods.size?methods.size+(printedSection(q)?' 个题组 · ':' 种考法 · '):''}${items.length} 道关联题</small></div>
      <h2><button class="link topic-name" aria-label="查看${esc(q.topic)}知识卡" onclick="showCard(${items[0]})">
        ${esc(q.topic)}${icon('chevron-right',17)}</button></h2>
      <div class="topic-status">
        <small>已做 ${done} / ${items.length}</small>
        ${window.kwizReader?.chapter(first)||''}
        ${meter(done,items.length,q.topic+'已做')}
      </div>
      <div class="notes ${summary?'':'muted'}">${rich(summary || '暂未添加知识笔记')}</div>
      <div class="row"><button class="link" onclick="editCard(topicGroups[${id}])">${icon('pencil',16)}编辑知识笔记</button>
      ${wrong.length?`<button class="link" onclick="practiceTopic(topicGroups[${id}],true)">错题 ${wrong.length}</button>`:''}
      <button class="soft push" onclick="practiceTopic(topicGroups[${id}])">专项练习${icon('arrow-right',16)}</button></div></section>`
  }).join('') || empty('没有匹配的知识点','换个关键词或导入题目后再试。')}</div>${pager(topicGroups.length,topicPage,size,'changeTopicPage')}`
}
function practiceTopic(group,mistakes=false){
  const items=mistakes?group.wrong:group.items
  if(items.length<=batchSize())return start(items)
  customPractice(group.q.bank,mistakes?'错题本':'智能组卷',group.q.topic)
}
function changeTopicPage(i) { listTopics(i); scrollTo(0,0) }

function showCard(id) {
  const q=Q[id], r=db.run
  const practicing=page==='练习' && r && r.pos<r.items.length
  if (practicing && (r.items[r.pos]!==id || r.scores[r.pos]==null)) return
  const group=collectTopics(q.bank,q.topic).get(topicKey(q))
  if (!group) {
    openModal(q.topic,`<div class="notes">${rich(q.note||'暂无知识笔记')}</div>
      <p>没有在用的关联题。恢复归档题后可以继续编辑。</p>`)
    return
  }
  const {items,methods,card,wrong}=group
  const steps=card.steps.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  const methodList=[...methods.entries()]
  const related=practicing ? relatedItems(r,q) : []
  const matching=related.filter(i=>practiceGroup(q) && practiceGroup(q)===practiceGroup(Q[i]))
  const sameExam=matching.length>0
  const more=sameExam?matching:related
  const actions=practicing ?
    (r.parent?'<small>请回到原组再开始新的加练。</small>':more.length?
      `<button class="primary" id="cardExtra">${sameExam?(printedSection(q)?'练同题组':'练同考法'):'练同类'} · ${more.length} 题${icon('arrow-right',16)}</button>`:
      '<small>本知识点的其他题都已在本组或加练中。</small>') :
    `${wrong.length?`<button id="cardWrong">错题 ${wrong.length}</button>`:''}
     <button class="primary" id="cardStart">专项练习 · ${items.length} 题${icon('arrow-right',16)}</button>`
  const completed=items.filter(i=>Q[i].ok!=null).length
  openModal(q.topic,`<div class="row between"><small>${esc(q.bank)} · ${items.length} 道关联题</small>
    <small>已做 ${completed} 题</small></div>
    ${meter(completed,items.length,'本知识点已做')}
    ${practicing && q.method?`<p class="current-method">${printedSection(q)?'原题编号':'本题考法'}　<b>${esc(q.method)}</b></p>`:''}
    ${window.kwizReader?.links(id)||''}
    ${card.note?`<div class="notes card-summary">${rich(card.note)}</div>`:''}
    ${steps.length?`<h3>解题步骤</h3><ol>${steps.map(s=>`<li class="notes">${rich(s)}</li>`).join('')}</ol>`:''}
    ${card.traps?`<h3>易混点</h3><div class="notes">${rich(card.traps)}</div>`:''}
    ${card.source?`<p class="notes muted">资料出处　${esc(card.source)}</p>`:''}
    ${!card.note && !steps.length && !card.traps?'<p class="muted">还没有知识笔记，可以记下解题步骤或容易出错的地方。</p>':''}
    ${!practicing && methodList.length?`<h3>${printedSection(q)?'按题组练习':'按考法练习'}</h3><div class="row method-list">
      ${methodList.map(([name,list],i)=>`<button data-method="${i}">${esc(name)} · ${list.length} 题</button>`).join('')}</div>`:''}
    <div class="row dialog-actions"><button id="editCard" class="link">${icon('pencil',16)}编辑知识笔记</button>
      <div class="push row">${actions}</div></div>`,'knowledge-card')
  $('editCard').onclick=()=>editCard(group,id)
  if ($('cardExtra')) $('cardExtra').onclick=()=>start(more,false,more.length,r)
  if ($('cardStart')) $('cardStart').onclick=()=>practiceTopic(group)
  if ($('cardWrong')) $('cardWrong').onclick=()=>practiceTopic(group,true)
  for (const btn of modal.querySelectorAll('[data-method]')) btn.onclick=()=>{
    const [name,pool]=methodList[btn.dataset.method]
    if(pool.length>batchSize()&&pool.every(i=>printedSection(Q[i])===name)){
      customPractice(q.bank,'智能组卷',q.topic,name)
    }else start(pool)
  }
}

function editCard(group,returnTo) {
  const {card}=group
  openModal('编辑知识笔记',`<form id="cardForm">
    <small>${esc(card.bank)} · ${esc(card.topic)}　同一知识点的 ${group.items.length} 道题共享</small>
    <label>核心结论<textarea name="note" id="noteInput" rows="3" autofocus placeholder="用一句话概括，支持 $…$ 公式">${esc(card.note)}</textarea></label>
    <label>解题步骤<textarea name="steps" rows="4" placeholder="每行写一步，自动编号">${esc(card.steps)}</textarea></label>
    <label>易混点<textarea name="traps" rows="2" placeholder="容易漏掉的条件或常见误区">${esc(card.traps)}</textarea></label>
    <label>资料出处<input name="source" value="${esc(card.source)}" placeholder="教材、章节或页码"></label>
    <p role="alert" class="error-text" id="cardError"></p>
    <div class="row end dialog-actions"><button type="button" onclick="closeDialog()">取消</button>
      <button class="primary">保存笔记</button></div>
    <div class="callout" id="discardCard" data-guard hidden>尚有未保存的笔记。
      <button type="button" onclick="$('discardCard').hidden=true;$('noteInput').focus()">继续编辑</button>
      <button type="button" onclick="modal.close()">放弃修改</button></div>
    </form>`,'knowledge-card')
  const form=$('cardForm')
  form.oninput=()=>{
    form.dataset.changed='1'
    $('discardCard').hidden=true
    $('cardError').textContent=''
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const next={...card}
    for (const [name,value] of new FormData(form)) next[name]=value.trim()
    const cards=[...(db.cards||[]).filter(c=>!same(c,card)),next]
    recordTime()
    if (!persist({...db,cards})) {
      $('cardError').textContent='未保存。请检查本地存储空间或其他页面的更新。'
      return
    }
    db.cards=cards
    if (page==='知识库') listTopics(topicPage)
    if (returnTo!=null) showCard(returnTo)
    else modal.close()
    notify('知识笔记已保存')
  }
}
