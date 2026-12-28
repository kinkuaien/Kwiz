const $ = id => document.getElementById(id)
const app = $('app'), modal = $('modal')
const ABC = 'ABCDEFGH'
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const icon = (name, size = 18) =>
  `<svg aria-hidden="true" class="glyph" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name] || ''}</svg>`
const set = (list, value) => list.map(v =>
  `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(v)}</option>`).join('')
const percent = (n, d) => d ? Math.round(1000 * n / d) / 10 + '%' : '—'
const dateLabel = time => new Date(time).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
const dateTime = time => new Date(time).toLocaleString('zh-CN', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false })
const timeLabel = ms => {
  const sec = Math.floor(ms / 1000)
  return [Math.floor(sec / 60), sec % 60].map(n => String(n).padStart(2,'0')).join(':')
}
const meter = (n, total, label) => `<progress aria-label="${esc(label)}" value="${n}" max="${total || 1}"></progress>`
const backBtn = (action, title) => `<button class="link" onclick="${action}">${icon('arrow-left',16)}${title}</button>`
const empty = (title, hint = '', action = '', symbol = 'inbox') => `<div class="empty">
  ${icon(symbol,30)}<h2>${esc(title)}</h2>${hint ? `<p>${esc(hint)}</p>` : ''}${action}</div>`
const isImage = v => typeof v === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v)
const imageFits = v => Math.floor((v.length-v.indexOf(',')-1-(v.endsWith('==')?2:v.endsWith('=')?1:0))*3/4) <= 1024*1024
const questionImage = q => q.missingImage ? '<p class="callout">这道题缺少题图，请从完整备份恢复或编辑题目补图。</p>' : isImage(q.image) ? `<button class="question-image" type="button" aria-label="放大题图" onclick="viewImage(this)">
  <img src="${q.image}" alt="题目附图"><span>${icon('zoom-in')}放大</span></button>` : ''

// Keep user text inert. Only explicit math delimiters are passed to the local renderer.
function rich(value) {
  const text = String(value ?? '')
  if (!window.temml || !/[$\\]/.test(text)) return esc(text)
  const parts = /(?<!\\)(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\(.+?\\\)|\$(?!\s|\$)(?:\\.|[^$\n])+?(?<!\\)\$)/g
  let html = '', end = 0
  for (const match of text.matchAll(parts)) {
    const token = match[0], block = token.startsWith('$$') || token.startsWith('\\[')
    const size = block || token.startsWith('\\') ? 2 : 1
    html += esc(text.slice(end, match.index))
    const span = document.createElement('span')
    span.className = block ? 'formula display' : 'formula'
    try {
      if (token.length > 4096) throw Error()
      temml.render(token.slice(size, -size), span, {
        displayMode:block, trust:false, throwOnError:true, maxExpand:300, maxSize:[20,100]
      })
      html += span.outerHTML
    } catch {
      html += `<span class="formula-error" title="公式无法显示，已保留原文">${esc(token)}</span>`
    }
    end = match.index + token.length
  }
  return html + esc(text.slice(end))
}

let noticeTimer
function notify(message) {
  clearTimeout(noticeTimer)
  $('notice').textContent = message
  noticeTimer = setTimeout(() => { $('notice').textContent = '' }, 2700)
}
function openModal(title, content, className = '') {
  modal.className = className
  modal.innerHTML = `<div class="modal-head between row"><h2 id="modalTitle">${esc(title)}</h2>
    <button class="icon-button quiet" type="button" aria-label="关闭" onclick="closeDialog()">${icon('x',21)}</button></div>${content}`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  modal.querySelector('[autofocus]')?.focus({preventScroll:true})
}
function closeDialog() {
  const guard=modal.querySelector('[data-guard]')
  if (!guard || !hasModalDraft()) return modal.close()
  guard.hidden=false
  guard.querySelector('button').focus()
}
modal.addEventListener('cancel',e=>{ e.preventDefault(); closeDialog() })
modal.addEventListener('click', e => {
  if (e.target !== modal) return
  const box = modal.getBoundingClientRect()
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) closeDialog()
})
function ask(title, message, action, onConfirm, danger = false) {
  openModal(title, `<p>${esc(message)}</p><div class="row end dialog-actions">
    <button autofocus onclick="modal.close()">取消</button>
    <button id="confirmAction" class="${danger ? 'danger' : 'primary'}">${esc(action)}</button></div>`)
  $('confirmAction').onclick = () => { modal.close(); onConfirm() }
}
function viewImage(btn) {
  const img = btn.querySelector('img')
  openModal('题目附图', `<div class="full-image"><img src="${img.src}" alt="题目附图" onclick="this.classList.toggle('original')"></div>
    <small>点按图片切换原始大小与适应窗口。</small>`, 'wide-modal')
}
function preferredTheme() {
  return window.kwizAndroid?.preference||document.documentElement.dataset.theme
}
function themeButton() {
  const mode = preferredTheme()
  const title = '显示设置'
  $('theme').setAttribute('aria-label', title)
  $('theme').title = title
  $('theme').innerHTML = icon(mode === 'dark' ? 'moon' : mode === 'light' ? 'sun' : 'monitor',20)
}
function appearance() {
  const theme=preferredTheme(), font=document.documentElement.dataset.font
  const uiStyle = document.documentElement.dataset.uiStyle === 'elegant' ? 'elegant' : 'classic'
  openModal('显示设置', `<h3 id="uiStyleLabel">UI 风格</h3><div class="ui-style-picker" role="radiogroup" aria-labelledby="uiStyleLabel" onkeydown="uiStyleKeys(event)">
    ${[['classic','经典','清爽明亮的 Google 风格'],['elegant','典雅','沉浸暗雅 · 磨砂玻璃']].map(([v,name,desc]) =>
      `<button type="button" class="ui-style-card" role="radio" aria-checked="${uiStyle===v}" tabindex="${uiStyle===v?0:-1}" data-ui-style-choice="${v}" onclick="setUiStyle('${v}')">
        <span class="ui-style-preview ${v}" aria-hidden="true"><i></i><i></i><b></b><b></b></span>
        <span class="ui-style-name">${name}</span><span class="ui-style-desc">${desc}</span>
        <span class="ui-style-check" aria-hidden="true">${icon('check',12)}</span></button>`).join('')}
    </div><h3>外观</h3><div class="row settings">
    ${[['auto','跟随系统','monitor'],['light','浅色','sun'],['dark','深色','moon']].map(([v,name,s]) =>
      `<button aria-pressed="${theme===v}" onclick="changeDisplay('theme','${v}')">${icon(s)}${name}</button>`).join('')}
    </div><h3>答题字号</h3><div class="row settings">
    ${[['normal','标准'],['large','大号'],['extra','特大']].map(([v,label]) =>
      `<button aria-pressed="${font===v}" onclick="changeDisplay('font','${v}')">${label}</button>`).join('')}</div>
    <p class="font-example">三点测交中，怎样确定中间基因？</p>
    <button class="primary full" onclick="modal.close()">完成</button>`)
}
// UI style is a local display preference (kwiz-ui-style), separate from the kwiz1 question data.
function setUiStyle(value) {
  const style = value === 'elegant' ? 'elegant' : 'classic'
  document.documentElement.dataset.uiStyle = style
  try { localStorage.setItem('kwiz-ui-style', style) } catch { notify('显示设置仅本次生效') }
  const y = scrollY
  if (page === '设置' && style === 'classic') page = '首页'
  // Only home/settings require new content. Rebuilding forms discards unsaved edits.
  if (page==='首页'||page==='设置') render()
  else renderTabs()
  scrollTo(0, y)
  appearance()
  modal.querySelector('[data-ui-style-choice="' + style + '"]')?.focus()
}
function uiStyleKeys(e) {
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return
  e.preventDefault()
  setUiStyle(document.documentElement.dataset.uiStyle === 'elegant' ? 'classic' : 'elegant')
}
function changeDisplay(key, value) {
  if(key==='theme'&&window.kwizAndroid?.setTheme)window.kwizAndroid.setTheme(value)
  else document.documentElement.dataset[key] = value
  try { localStorage.setItem('kwiz-' + key, value) } catch { notify('显示设置仅本次生效') }
  themeButton()
  if (page === '设置') render()
  appearance()
  modal.querySelector(`[onclick*="'${value}'"]`)?.focus()
}
function pager(total, index, size, action) {
  const pages = Math.ceil(total / size)
  if (pages <= 1) return ''
  return `<div class="row pager">
    <button ${index ? '' : 'disabled'} onclick="${action}(${index-1})">${icon('chevron-left',16)}上一页</button>
    <span>${index+1} / ${pages}</span>
    <button ${index+1 < pages ? '' : 'disabled'} onclick="${action}(${index+1})">下一页${icon('chevron-right',16)}</button>
    </div>`
}
function searchBox(label, value, action) {
  return `<label class="search">${icon('search',18)}<input type="search" aria-label="${label}" value="${esc(value)}"
    placeholder="${label}" oninput="${action}"></label>`
}
