// KWIZ:SEED:START
const seed=[
['遗传学','三点测交','亲本型为 ABC 和 abc，双交换型为 AbC 和 aBc，中间基因是？',['A','B','C','无法判断'],'B','对比 ABC 与 AbC，只有 B 位点不同。','将双交换型与最相似的亲本型配对，发生改变的位点就是中间基因。'],
['遗传学','三点测交','若亲本型为 ABC 和 abc，中间基因为 C，双交换型是哪一组？',['AbC 和 aBc','aBC 和 Abc','ABc 和 abC'],'C','交换中间位点 C 后得到 ABc 与 abC。'],
['遗传学','三点测交','计算某一区间的重组率时，应计入哪些后代？',['该区间单交换型','另一区间单交换型','双交换型','亲本型'],'AC','双交换在两个区间各发生一次，因此两个区间都要计入。'],
['遗传学','干涉','并发系数为 0.6 时，干涉值是多少？',['0.4','0.6','1.6'],'A','1 − 0.6 = 0.4。','干涉值 = 1 − 实际双交换率 / 理论双交换率。'],
['遗传学','干涉','实际双交换率与理论值相等时存在正干涉。',['正确','错误'],'B','并发系数为 1，干涉值为 0。'],
['生物化学','糖酵解','糖酵解的主要场所是？',['线粒体基质','细胞质基质','细胞核'],'B','糖酵解的各步反应在细胞质基质中进行。','一分子葡萄糖经糖酵解形成两分子丙酮酸，净生成 2 ATP 和 2 NADH。'],
['生物化学','糖酵解','一分子葡萄糖经糖酵解净生成多少 ATP？',['2','4','6'],'A','消耗 2 ATP，生成 4 ATP，净得 2 ATP。'],
['生物化学','糖酵解','哪些酶催化糖酵解中的不可逆步骤？',['己糖激酶','磷酸果糖激酶-1','烯醇化酶','丙酮酸激酶'],'ABD','第 1、3、10 步在细胞内通常不可逆。'],
['生物化学','三羧酸循环','乙酰辅酶 A 与哪种物质缩合形成柠檬酸？',['苹果酸','草酰乙酸','琥珀酸'],'B','柠檬酸合酶催化这一反应。','每轮循环产生 3 NADH、1 FADH₂、1 GTP 或 ATP 和 2 CO₂。'],
['生物化学','三羧酸循环','每轮三羧酸循环生成多少 NADH？',['1','2','3'],'C','异柠檬酸、α-酮戊二酸和苹果酸的氧化各产生一个 NADH。']
].map(([bank,topic,title,options,answer,why,note])=>({bank,topic,title,options,answer,why,note}))
const demoMethods=['判断中间基因','推断双交换型','计算重组率','计算干涉值','判断干涉类型','定位反应场所','计算净产量','辨别不可逆步骤','识别反应底物','计算净产量']
seed.forEach((q,i)=>q.method=demoMethods[i])
// KWIZ:SEED:END
const db = loadData()
let Q = db.questions
const active = q => !q.archived && !q.retired
const ids = () => Q.flatMap((q,i) => active(q) ? [i] : [])
const banks = () => [...new Set(Q.filter(active).map(q => q.bank))]
const status = q => q.ok == null ? '未做' : q.ok ? '做对' : '做错'
const due = q => q.due != null ? q.due <= Date.now() : q.ok === false
const same = (a,b) => a.bank === b.bank && a.topic === b.topic
const questionType = q => isWritten(q) ? q.type : q.answer.length > 1 ? '多选题' : q.options.join('|') === '正确|错误' ? '判断题' : '单选题'
const shortcutsData = [
  ['到期复习','calendar-check-2','blue',due],
  ['未做','layers','teal',q => q.ok == null],
  ['错题本','book-x','red',q => q.book],
  ['易错','flag','gold',q => q.hard]
]
const navItems = [['首页','house'],['题库','library-big'],['复习','refresh-cw'],['知识库','notebook-text'],['统计','chart-no-axes-column']]
let page = '首页', bank = '', filter = '', word = '', historyIndex = -1
let topicSearch = '', topicBank = '', topicPage = 0
let draftDirty = false
function hasDraft() {
  return draftDirty || hasModalDraft() || (page === '导入' && !!importState?.changed)
}
function rememberPractice(open) {
  try {
    if (open) sessionStorage.setItem(practiceKey,'1')
    else sessionStorage.removeItem(practiceKey)
  } catch {}
}
function go(p, b = '', f = '', force = false, previous = null) {
  if (hasDraft() && !force) {
    ask('离开当前页面？', '尚未保存的编辑内容将丢失。', '放弃更改', () => go(p,b,f,true),true)
    return
  }
  if (!previous) pushScreen(p)
  if (modal.open) modal.close()
  if (page === '练习') pauseClock()
  if (page==='练习' && p!=='练习' && db.run?.no && !hasRun(db.run) && db.reports?.some(r=>r.no===db.run.no)) {
    db.run=db.suspended?.shift() || null
    save()
  }
  if (page === '导入') clearImport()
  draftDirty = false
  page = p
  bank = b
  filter = f
  word = ''
  if (['复习','题库','归档'].includes(p)) resetManager()
  if (p === '知识库') { topicSearch = ''; topicBank = b; topicPage = 0 }
  if (previous) restoreScreen(previous)
  rememberPractice(p === '练习')
  render()
  if (previous?.savedOpen && app.querySelector('.saved-block')) app.querySelector('.saved-block').open=true
  if (previous?.pausedOpen && app.querySelector('.paused.panel')) app.querySelector('.paused.panel').open=true
  app.focus({preventScroll:true})
  scrollTo(0,previous?.y||0)
  rememberScreen()
}
function render() {
  const focused = page === '练习' && db.run?.pos < db.run?.items.length
  document.body.classList.toggle('focused', focused)
  document.title = page === '首页' ? 'Kwiz · 百题斩' : page + ' · Kwiz'
  renderTabs()
  renderPage()
}
function renderTabs() {
  const elegant = document.documentElement.dataset.uiStyle === 'elegant'
  document.body.dataset.page = page
  const tab = ({'归档':'题库','导入':'题库','历史':'统计','回顾':'统计','备份':elegant?'设置':'首页'})[page] || page
  const items = elegant ? [...navItems, ['设置','settings-2']] : navItems
  displayTabs(items,tab)
}
function renderPage() {
  switch (page) {
    case '首页': return home()
    case '导入': return importPage()
    case '练习': return quiz()
    case '备份': return backupPage()
    case '统计': return stats()
    case '历史': return historyPage()
    case '回顾': return report(db.reports[historyIndex],true)
    case '知识库': return knowledge()
    case '设置': return elegantStyle()?elegantSettings():go('首页')
    default: return manager()
  }
}
function shortcuts() {
  const current = Q.filter(active)
  return `<div class="quick">${shortcutsData.map(([name,symbol,color,test]) => `
    <button onclick="go('复习','','${name}')" class="quick-item" ${page==='复习' && filter===name ? 'aria-pressed="true"' : ''}>
      <span class="tint ${color}">${icon(symbol,21)}</span>
      <span>${name}</span><b>${current.filter(test).length}</b>${icon('chevron-right',16)}</button>`).join('')}</div>`
}
function weekSummary(days,streak) {
  const today = days.at(-1)
  return `<div class="week">
    <div class="row between"><h2>学习日历</h2><button class="link" onclick="go('统计')">学习统计${icon('chevron-right',15)}</button></div>
    <div class="week-days">${days.map(({date,total},i) =>
      `<div class="day ${i===6 ? 'today' : ''} ${total ? 'studied' : ''}" title="${dateLabel(date)}作答 ${total} 次">
        <span>${i===6?'今':'日一二三四五六'[date.getDay()]}</span><b>${total ? icon('check',17) : date.getDate()}</b>
        <span class="sr-only">作答 ${total} 次</span></div>`).join('')}</div>
    <div class="day-stats"><div><span>今日作答</span><b>${today.total}<small> 次</small></b></div>
      <div><span>${today.total===today.auto?'今日正确率':'客观正确率'}</span><b>${percent(today.right,today.auto)}</b></div>
      <div><span>连续学习</span><b>${streak}<small> 天</small></b></div></div>
    </div>`
}
function heroMeterHTML(today) {
  const value=today.ids.size, goal=dailyGoal()
  const pct=Math.min(100,Math.round(1000*value/goal)/10)
  return `<button class="hero-meter" onclick="planSettings()" aria-label="${value} / ${goal} ${value>=goal?'目标达成':'每日目标'}，设置学习计划">
    <span class="hero-ring"><svg viewBox="0 0 120 120" aria-hidden="true">
      <circle class="hero-ring-track" cx="60" cy="60" r="51"></circle>
      ${pct?`<circle class="hero-ring-value" cx="60" cy="60" r="51" pathLength="100" stroke-dasharray="${pct} 100"></circle>`:''}</svg>
      <b>${value}<small> / ${goal}</small></b></span>
    <span class="hero-ring-label">${value>=goal?'目标达成':'每日目标'}${icon('pencil',12)}</span></button>`
}
const elegantStyle = () => document.documentElement.dataset.uiStyle === 'elegant'
let settingsFrom = '首页'
function openSettings() {
  if (page !== '设置') settingsFrom = page
  go('设置')
}
function elegantHome() {
  const live=Q.filter(active), {today,streak}=studyDays()
  const {detail,cta,action}=suggestedStudy(live,today)
  const mistakes=live.filter(q=>q.book).length
  const nav=[...navItems, ['设置','settings-2']]
  app.innerHTML=`<div class="home-intro">
    <button class="elegant-entry" onclick="openSettings()" aria-label="设置与外观"><img src="assets/kwiz.png" alt=""></button>
    <nav class="elegant-topnav" aria-label="典雅导航">${nav.map(([name]) =>
      `<button ${name==='首页' ? 'aria-current="page"' : ''} onclick="${name==='设置' ? 'openSettings()' : `go('${name}')`}">${name}</button>`).join('')}
      <button class="elegant-import" onclick="go('导入')">${icon('upload',16)}导入题库</button></nav>
    ${accountBar()}
    <div class="elegant-title"><h1>Kwiz</h1><p>${dateLabel(Date.now())}　星期${'日一二三四五六'[new Date().getDay()]}</p>
      <button class="quiet goal-tag" onclick="planSettings()" title="设置学习计划">${icon('target',16)}今日 ${today.ids.size} / ${dailyGoal()} 题${streak?' · 连续 '+streak+' 天':''}${icon('pencil',13)}</button>
    </div>
    <div class="elegant-tiles">
      <button class="elegant-tile" onclick="${action}"><span>${cta}</span><b>${esc(detail)}</b></button>
      <button class="elegant-tile" onclick="customPractice()"><span>自选练习</span><b>按题库、范围或题型组卷</b></button>
      <div class="elegant-links">
        <button class="quiet" onclick="go('复习','','到期复习')">${icon('calendar-check-2',16)}到期 ${live.filter(due).length}</button>
        <button class="quiet" onclick="go('复习','','错题本')">${icon('book-x',16)}错题 ${mistakes}</button>
        <button class="quiet" onclick="go('导入')">${icon('upload',16)}导入</button>
      </div>
    </div>
  </div>`
}
// Elegant-only "我的 / 设置" page. Paused and saved practices moved here from the classic home.
function elegantSettings() {
  const theme=preferredTheme(), font=document.documentElement.dataset.font
  const themeName = {auto:'跟随系统', light:'浅色', dark:'深色'}[theme] || '跟随系统'
  const fontName = {normal:'标准', large:'大号', extra:'特大'}[font] || '标准'
  const row = (tone, symbol, label, action, value = '') => `<button class="elegant-row" onclick="${action}">
    <span class="elegant-ico ${tone}">${icon(symbol,19)}</span><span class="grow">${label}</span>
    ${value ? `<small>${value}</small>` : ''}${icon('chevron-right',17)}</button>`
  const paused = pausedRuns(), saved = savedHome()
  app.innerHTML = `<div class="elegant-settings">
    <h1 class="sr-only">设置</h1><div class="elegant-settings-bar"><button class="icon-button quiet" aria-label="返回" onclick="go('${settingsFrom === '设置' ? '首页' : settingsFrom}')">${icon('chevron-left',24)}</button></div>
    <div class="elegant-brand"><span class="elegant-logo"><img src="assets/kwiz.png" alt=""></span><b>Kwiz · 百题斩</b></div>
    <div class="elegant-group">
      ${row('teal','target','学习计划','planSettings()',dailyGoal()+' 题 / 天')}
      ${row('amber','settings-2','答题设置','practiceSettings()')}
      ${row('teal', 'sparkles', '外观 &amp; 沉浸场景', 'appearance()', '典雅 · ' + themeName)}
      ${row('violet', 'type', '答题字号', 'appearance()', fontName)}
      ${row('blue', 'upload', '导入题库', "go('导入')")}
      ${row('amber', 'hard-drive', '备份与恢复', "go('备份')")}
      ${row('slate', 'archive', '已归档', "go('归档')")}
    </div>
    ${paused || saved ? `<div class="elegant-saved">${paused}${saved}</div>` : ''}
    ${accountBar()}
  </div>`
}
function home() {
  window.cloudHome?.()
  if (elegantStyle()) return elegantHome()
  const live=Q.filter(active), {days,today,streak}=studyDays()
  const {title,detail,cta,action}=suggestedStudy(live,today)
  const groups = new Map()
  for (const q of live) {
    if (!groups.has(q.bank)) groups.set(q.bank,[])
    groups.get(q.bank).push(q)
  }
  app.innerHTML = `${accountBar()}<div class="home-intro">
    <section class="hero">
      ${heroMeterHTML(today)}
      <div class="hero-copy"><div class="hero-date">${icon('calendar-days',16)}${dateLabel(Date.now())}　星期${'日一二三四五六'[new Date().getDay()]}</div>
      <h1>${title}</h1><p>${esc(detail)}</p></div>
      <div class="hero-actions"><button onclick="${action}">${cta}${icon('arrow-right',17)}</button>
      ${live.length?`<button class="custom-action" onclick="customPractice()">${icon('settings-2',16)}自选练习</button>`:''}</div>
    </section>${weekSummary(days,streak)}</div>
    ${pausedRuns()}
    ${savedHome()}
    ${shortcuts()}
    <div class="section-head"><h2>我的题库 <small>${groups.size}</small></h2>
      <button class="link" onclick="go('题库')">全部题库${icon('chevron-right',16)}</button></div>
    <div class="bank-grid">${[...groups].map(([b,qs],i) => {
      const n = qs.filter(q=>q.ok!=null).length, right = qs.filter(q=>q.ok).length
      const symbol = /遗传/.test(b)?'dna':/化学/.test(b)?'flask-conical':/数学|统计/.test(b)?'sigma':/物理/.test(b)?'atom':'book-open'
      return `<article class="bank-card">
        <div class="row"><span class="tint ${['blue','teal','gold','red'][i%4]}">${icon(symbol,26)}</span>
          <div class="grow"><h3><button class="bank-title" onclick="go('题库',banks()[${i}])">${esc(b)}</button></h3>
          <small>${qs.length} 道题　${new Set(qs.map(q=>q.topic)).size} 个知识点</small></div>
          <button class="study-bank" aria-label="练习${esc(b)}" title="练习该题库" onclick="startBank(${i})">${icon('play',16)}练习</button></div>
        ${meter(n,qs.length,b+'已做')}
        <div class="row between"><small>已做 ${n} / ${qs.length}</small><small>答对 ${right} 题</small></div></article>`
    }).join('') || empty('还没有在用的题库','从文件导入或恢复已归档的题目。',`<button onclick="go('归档')">已归档</button>`)}</div>
    <div class="section-head"><h2>最近练习</h2>${db.history.length ? `<button class="link" onclick="go('历史')">全部记录${icon('chevron-right',16)}</button>` : ''}</div>
    <div class="recent panel">${historyRows(0,3) || `<div class="row soft-empty">${icon('history',21)}完成一组练习后，可以在这里查看成绩和解析。</div>`}</div>
    <footer><span>${cloudEnabled?icon('cloud-upload',16)+' 账号资料自动同步':icon('hard-drive',16)+' 题库与进度保存在本机'}</span><button class="link" onclick="practiceSettings()">答题设置</button><button class="link" onclick="go('备份')">备份与恢复${icon('chevron-right',15)}</button></footer>`
}
function startBank(index) {
  const name = banks()[index]
  const pool=ids().filter(i=>Q[i].bank===name)
  if(pool.length>batchSize())return customPractice(name)
  start(pool)
}
async function launch() {
  const demo=!!readError
  if (Q.some(q=>pictureRef(q.image))) await loadPictures(db)
  flushResponse()
  try {
    document.documentElement.dataset.font = localStorage.getItem('kwiz-font') || 'normal'
    if (!readError && sessionStorage.getItem(practiceKey) && db.run) page='练习'
  } catch {}
  themeButton()
  $('importButton').innerHTML = icon('upload',18) + '导入题库'
  if (readError) storageWarning(readError + (demo?'当前为临时示例，原数据不会被覆盖。':''))
  render()
  beginTrail()
}
launch()
