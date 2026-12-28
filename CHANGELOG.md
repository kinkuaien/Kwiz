# Kwiz 变更记录

## Kwiz 0.13.2 · 2026-12-28

- 公开源码快照使用示例账号名和占位域名。公开版默认只打包示例题，保留自托管和课程构建代码。下文为原项目历史，部署状态与测试数据量不代表公开版。

- 修复安卓手机横屏时部分旧版 WebView 重复显示日历标题和登录按钮的问题。将之前针对平板的进度环和日历分层处理扩展到高度不足 520 点的双栏窗口。保留原有题库和练习记录。
- 同步更新手机、平板、网页与离线单文件版本，安装包构建号 15。涉及 tablet.css、tests/native-navigation.cjs、index.html、ios/build.sh、README.md、docs/、independent/bundle.js、private-site/worker/index.js 及 dist/ 交付文件。
- 另补充 tests/local-cloud.sh、安卓截图、同步与网络说明。新版手机和 HD 签名 APK 各 525,057 字节，未签名 IPA 为 594,387 字节。Android 14、WebView 113 模拟器复测安卓左右横屏、滚动和竖屏。两个应用从上一版覆盖安装后均保留各自的本地作答和错题。
- 升级沿用原包名、证书或签名团队，无需重新导入。云端更新后刷新网页或重开 App 即可，离线入口需更新安装包。当前测试网络直连私人云地址超时，使用本机原有代理网络时可访问，安装包未内置代理。真机与其他网络仍需验证。
- 私人云已更新到 0.13.2，线上游客页面与本地构建逐字节一致。Chrome 和 WebKit 分别通过开练、判分、刷新续练、切换外观与 12 项匿名权限检查。安卓手机与 HD 均在应用内完成线上游客练习。账号登录与跨端同步使用隔离的测试云验证，未使用正式账号。
- 最终版源码、离线文件和安装包检查通过。复测 iPadOS 27.2 模拟器四向旋转、小窗与全屏切换、iPhone 17 Pro 模拟器底栏和横竖屏切换。iPhone 的 XCUITest 在系统通信超时后未跑完全程，另用隔离构建确认旋转后可恢复导航并保留作答。两个浏览器引擎各检查 216 个平板状态，未发现布局异常。新增手机错题解析和 HD 双栏答题预览。

## Kwiz 0.13.1 · 2026-12-28

- iPad 小窗中系统窗口按钮可能挡住首页标志和答题返回键。iPadOS 26 起从窗口读取包含转角控件的顶部安全区，调整窗口时自动重排内容。手机和网页同步更新到 0.13.1，安装包构建号 14。通用未签名 IPA 594,362 字节，安卓手机和 HD 签名 APK 各 525,057 字节。
- 新增 iPad 系统界面回归脚本及首页和双栏答题预览。涉及 ios/Kwiz.swift、ios/build.sh、index.html、tests/ios-window.sh、tests/ios-window/、tests/local-cloud.sh、tests/native-navigation.cjs、tests/tablets.cjs、README、docs/、independent/bundle.js、private-site/worker/index.js 和 dist/ 交付文件。
- iPadOS 27.2 模拟器实测 375 × 775 小窗返回键避开系统按钮，四向旋转、导航滑动、退出后放大到全屏均通过。0.13.0 覆盖安装后测试登录和进度保留。iPhone 17 Pro 模拟器通过本地开练、滑动底栏、退出及横竖屏切换。重新通过四组浏览器回归、两个引擎各 216 个平板状态、16 组会话和合并测试、离线包桥接及文件检查。
- 线上首个响应仍为上一版，随后复查 0.13.1 游客页与构建文件一致。Chrome 和 WebKit 各通过 12 项匿名权限检查。新增两套独立的本地测试数据，避免连续回归触发登录限流。未降低正式服务限流。账号、跨端题库与错题、阅读同步、804 页摘要和校对流程复测通过。
- 安卓和 iOS 延续原包名与应用标识，直接覆盖升级，iOS 需使用原团队重新签名。无需重新注册或迁移数据。尚未在实际手机或平板验证，iPadOS 27.3 真机的签名安装、外接键盘和多窗口需后续实测。

## Kwiz 0.13.0 · 2026-12-28

- 为手机、平板和网页提供同一个私人云入口。新增可并排安装的安卓手机 Kwiz 与平板 Kwiz HD，最低 Android 8.0，需可用的新版系统 WebView。两个签名 APK 各 525,057 字节。支持系统返回、深浅色、文件导入导出、慢网提示和独立本地版。
- iPhone 和 iPad 共用构建 13 的未签名 IPA，最低 iOS 或 iPadOS 17。新增 iPad 图标、四向旋转、可调整窗口和分屏布局。题库内容就绪即可进入，切换本地与重连时取消旧的等待提示，避免前一次加载超时中断新页面。
- 优化底部主导航与答题操作，支持点按、沿导航滑动、减少动态效果和高对比显示。iOS 和 iPadOS 26 起使用系统液态玻璃主导航。平板随窗口从底栏切换到侧栏，宽屏答题卡与题目并排，缩窄窗口仍保留草稿和作答。
- 注册及改密统一为 6 至 12 位。临时密码和旧版超长密码先验证，再在原账号设置新密码。默认保持登录，活跃期间滚动续期，连续约 400 天不使用或清除数据后需重新登录。可选最长 12 小时的临时会话，支持查看与撤销指定设备。改密后其他设备需重新登录，会话失效时遮住账号页，重新验证后可继续操作。
- 兼容旧版仍有效的会话与学习记录。网页刷新、App 重开即可读取云端新版，安装包内的新导航和本地版需覆盖升级。iOS 保持原签名团队和应用标识，安卓更新沿用原证书和包名。无需重新导入题库，卸载或切换入口前先确认同步并导出备份。不同 App 的本地版与游客进度独立保留。
- 涉及 android/、ios/、independent/、private-site/client.js、private-site/worker/index.js、index.html、app.js、ui.js、navigation.js、practice.js、study-tools.js、storage.js、learning.js、glass.js、glass.css、tablet.css、elegant.css、experience.css、scripts/ 的本地云和包校验脚本、tests/、README.md、docs/ 以及离线单文件和版本目录。
- 通过四组浏览器回归，每组 29 项基础、10 项体验、连续 10 题触屏和 239 个布局状态。两种引擎各检验 216 个平板状态。16 组会话和合并测试、独立浏览器重启、异地撤销、平板断网作答再同步、原书 804 页本机摘要检查和安装包校验通过。安卓模拟器覆盖安装与重启、错题同步和系统文件读写。复测命令和已知限制见 [回归检查](docs/QA.md)。
- 私人云已发布，线上游客页与构建产物一致。Chrome 和 WebKit 各通过游客开练、刷新、换肤和 12 项匿名访问检查。iPad Air 模拟器通过账号重启、四向旋转与点按和滑动主导航。缩放窗口时发现左上角覆盖问题，后续由 0.13.1 修复。

## Kwiz 0.12.2 · 2026-12-28

- 修复独立阅读中跨章节翻页、切换章节或加载失败后换书，可能重置其他书签的问题。每本书只记成功显示的页码。题后核对仍按章节联动，并与个人书签分开。
- 手机和电脑分开读两本资料时，按书合并阅读位置。最近一次改变页码的时间与最近一次切书的时间分开记录，向前回读也能保存。
- 涉及 independent/reader.html、private-site/merge.js、storage.js、index.html、ios/build.sh、tests/merge.cjs、tests/reading-pair.cjs、tests/ios-loading.cjs、README、docs 及构建产物。未签名 iOS 构建 12，交付目录为 Kwiz 0.12.2，IPA 为 569,694 字节。
- 在旧版重现笔记第 23 页、题册第 80 页被替换成 267 和 154 的问题。新版通过 10 组合并测试、2,025 组双端页码组合检查、断网切书、跨章节切换、双端分读后重连、804 页本地摘要校验及 IPA 解包桥接检查。Swift 加载方法使用模拟控件通过慢网、超时、切换本地、异常响应与重新连接测试，完整系统界面待真机检查。
- 现有私人云已发布本版。原页清单为 804 张，合计 384,937,339 字节。正式网页在 Chromium 和 WebKit 各通过游客开练、判分、刷新续练、账号入口、外观切换及 10 个匿名访问限制检查。题库中 1,776 个不同题号都具备三类可用页码。未逐题人工核对内容。
- 最终源码与单文件在 Chromium 和 WebKit 的四组回归均通过 29 项基础、10 项体验、连续 10 题触屏及 239 次布局检查。两个入口分别通过 78 加 103 个状态的 axe 检查，账号与校对另检查 9 个状态。同步模拟和双端回归通过。交付名称、版本、图标、未签名状态及内置文件已核对。
- 旧书签可读，原题库和账号不变。保存进度后刷新网页或重开 App 即可。旧版已被改写的页码没有历史快照，需要手动再打开正确页码。同一本书在两端同时翻页时使用设备时间，时钟偏差可能影响先后顺序。未使用本人账号或 iOS 27.3 真机验证。

## Kwiz 0.12.1 · 2026-12-28

- 修复在 WebKit 的自选练习中，直接修改题数后第一次点击「开始练习」有时无效。数字框改为在输入时更新计数，选择框和开关仅在选项变化时更新，移除失焦时重复改写按钮的操作。手机无需先关闭数字键盘。
- 涉及 learning.js、index.html、ios/build.sh、tests/experience.cjs、tests/live-guest.cjs、scripts/check-release.cjs、生成入口、README 与 docs。发布文件仍按版本单独保存。iOS 构建号 11，应用标识和最低系统版本保持不变。
- 在隔离 WebKit 上复现并对比鼠标、触屏、延迟点击和保持原题数的情况。新增一次轻触进入练习的用例。正式网址在 Chromium 和 WebKit 均验证游客登录与注册入口、直接改题数、排除选项、判分、刷新续练、典雅切换及每端 10 项匿名访问限制。正式测试只发 GET 请求。
- 无数据迁移。网页保存后刷新，iPhone 可先备份再以原团队和应用标识签名覆盖。原书及校对稿继续仅供所属账号在线访问。实际学习账号未经登录测试，原书的章节起始页和 OCR 仍需人工核对。
- 补全 README.md、docs/IOS.md、SYNC.md、Kwiz-PRD.md、ROADMAP.md、QA.md 和 REFERENCES.md，说明账号范围、原书入口、校对入库、断网恢复、选型及验收步骤。新增 tests/ios-bridge.cjs，检查交付包内的 HTML 与手机桥接脚本。
- 本版源码和离线单文件在 Chromium、WebKit 的四组运行均通过 29 项回归、10 项体验、连续 10 题触屏和 239 次布局检查。两个入口分别通过 78 个基础与 103 个扩展状态的 axe 检查，账号与校对另检查 9 个状态。7 组合并、模拟同步及隔离双端测试通过。隔离 Worker 对 804 张原页逐页核对摘要，验证其他账号拒绝访问、跨端阅读和校对入库。正式服务仅做匿名只读检查。
- 交付的未签名 IPA 为 569,675 字节，SDK 27.3，最低 iOS 17，未包含私人课程。解包后在断网 WebKit 中检查横竖屏、底部安全区、单击开练、续练、导出及切回云端的消息。早期 iOS 27.2 模拟器已观察到加载提示与全屏在线首页。后续 CoreSimulator 服务中断，未验证原生断网重试闭环、系统文件选择器及 iOS 27.3 真机签名安装。

## Kwiz 0.12.0 · 2026-12-28

- 为了让手机打开就能刷题，首页按续练、到期复习和新题安排一组，新增每日去重目标、每组题数、连续天数与自选组卷。支持按题库、知识点、题册分组、题型和状态选择题目，保留乱序和模拟考试。
- 新增按原始选项排除、先选后确认、答对后自动切题和可筛选的答题卡。手机保留底部操作，电脑并排显示答题卡，交卷前隐藏结果。切换外观保留未保存的表单，判分后可核对打乱前的选项字母。
- 复习页增加到期安排、错题巩固情况、搜索、排序和移动筛选。统计支持 7 天和 30 天日历、单日作答、薄弱专题及错题重练，补传的作答按实际时间统计。错题连续答对两次后可手动移出。
- 保留 1,776 道正式题目编号。题库构建时清理 27 个题干和 2 个选项末尾的固定广告文字，按 9 类题册分组展示。新增私人原书阅读器、逐题核对、章节切换、放大和跨端阅读进度。上传 804 张原页到当前私人云，只有 demo_owner 登录后可查阅原页及 289 条候选校对稿。草稿需人工核对并明确确认入库。移除原先把单道题号列成一种考法的显示方式。
- 以账号、题目、练习与作答标识合并两端进度。处理同时加题、独立交卷编号冲突、迟到的作答、近期错题、笔记和阅读位置，答题期间延后应用远端变化。大库简答逐字写入当前题草稿，停笔 320 毫秒或切题后合并保存。App 内增加慢网提示、重新连接和独立本地入口。
- 主要文件包括 index.html、app.js、learning.js、study-tools.js、practice.js、knowledge.js、manage.js、reports.js、storage.js、written.js、editor.js、ui.js、navigation.js、各主题样式及 experience.css，另有 scripts 下的构建和校对脚本、private-site 下的同步与合并模块、independent 下的账号与资料服务、ios、tests、README 和 docs。网页及未签名 IPA 依次放在同名版本目录，iOS 构建号 10。
- 验证通过源码和单文件版的 Chromium、WebKit 各 29 项原回归、9 项新增用例、10 题触屏流程和 239 个布局检查。单文件版 78 加 103 个状态的 axe 检查通过。7 组合并测试、隔离 HTTPS 测试账号、错题同步、校对入库、双端续读、804 页逐页摘要校验通过。正式环境已发布，Chrome 游客模式及权限边界验证通过。线上 WebKit 发现直接填题数再点开始有时不生效，后续修复见新版。
- 旧数据沿用原存储，首次打开自动补充必要标识。先导出完整备份再覆盖安装。同一字段并发修改仍可能相互覆盖。扫描内容没有逐题校对，高分笔记定位到章节起始页。未使用真实账号登录或在 iOS 27.3 真机安装。

## Kwiz 0.11.0 · 2026-12-27

- 按用户提供的 PNG 更换双主题、账户弹窗、标签页、主屏幕和 iOS 图标，减少单文件重复嵌入。
- 新增显示密码、提交防重和首次改密焦点提示。关闭账户弹窗清空输入。
- 涉及 assets/kwiz.png、index.html、app.js、style.css、scripts/portable.cjs、independent/build.cjs、ios/build.sh、生成入口、README 和 docs。
- 本地账号及模拟同步通过，线上两套主题和登录图标已验证。IPA 版本和图标已核对，未在真机安装。无需迁移数据，原签名覆盖安装。

## Kwiz 0.10.0 · 2026-12-26

- 合并用户提供的 elegant 包，新增经典与典雅切换、胶片背景、进度环和设置页。答题卡与交卷等操作移到顶部，答后可展开更多工具。移除外部字体请求，沿用系统字体。
- 修复两套首页账号和同步入口、旧考试记录缺少 picks 时首页报错、浅色底栏对比度及 iOS 首页安全区。保留真实云库、账号和记录，无需迁移。
- 涉及 index.html、app.js、practice.js、ui.js、google.css、elegant.css、ui-style.css、assets、scripts/portable.cjs、private-site/prepare.cjs 及生成入口、independent/build.cjs、ios/build.sh、ios/bridge.js、tests/regression.cjs、README 和 docs。
- Chrome 回归 29 项通过，本地账号、双端模拟同步通过。线上游客切换典雅、刷新保持和登录框验证通过。IPA 已检查，真机待验。

## Kwiz 0.9.0 · 2026-12-25

- 新增游客入口、账号登录、首次改密和一次性邀请码注册。游客可练习 10 道示例题和导入自己的题库，只在本机保存。
- 移除共享密钥入口。登录后才加载私人题库并按账号同步。原独立云库归预置账号，其他账号有独立进度。游客进度不会自动并入。更新前备份本地记录。
- 涉及 independent/server.mjs、build.cjs、ios/build.sh、tests/accounts.cjs、.gitignore、README 和 docs 下 IOS、SYNC、QA、Kwiz-PRD、ROADMAP。
- 线上验证游客、临时密码改密提示和匿名拒绝。本地验证注册、同步、拒绝邀请码复用及退出。交付包版本及三份邀请码摘要核对通过。未实测本版真机。

## 2026-12-25 · 0.8.0（6）独立云端

为解除原登录服务的地区限制，使用独立密钥和 Cloudflare Durable Object，修复表单来源校验与代理弱 ETag 导致的同步冲突。涉及 independent、ios/Kwiz.swift、ios/bridge.js、ios/build.sh、.gitignore、tests/independent.cjs、docs 下 SYNC、IOS、QA、ROADMAP、Kwiz-PRD。线上双浏览器和临时 iOS 27.2 模拟器测试包联通，验证错题与进度。正式未签名 IPA 归档通过且不含密钥。未测真机，原站保留，历史数据请先导出完整备份再恢复。

按时间倒序。早期条目按项目文件和开发记录回填，版本名表示开发阶段。后续每次变更在此记录原因、影响、文件和验证。

## 2026-12-25 · 0.7.0（5）应用内练习与自动同步

为取消外部浏览器跳转和手动整库传输，ios/Kwiz.swift、bridge.js、build.sh 默认在应用内打开私人站点，保留旧版本地资料。private-site 下 client.js、prepare.cjs、server.mjs、worker/index.js 增加自动同步、题目 ID、作答合并与并发写入检查。更新 docs 下 IOS、SYNC、QA、Kwiz-PRD 和 ROADMAP。生成 dist/Kwiz-unsigned.ipa 及 dist/Bio/Kwiz-1776.json。

私人部署成功。tests/cloud-pair.cjs 和 tests/private-sync.mjs 使用隔离浏览器及模拟存储验证，IPA 归档、ARM64、未签名检查通过。iOS 27.2 模拟器显示应用内登录和重试入口，认证服务返回地区不支持，线上真机双端尚待验证。旧云备份自动升级，旧本地库独立保留，恢复前先备份。并发编辑同字段可能覆盖。

## 2026-12-25 · 0.6.4 私人云题库

为便于更新并减小安装包，ios/Kwiz.swift、ios/build.sh 新增系统浏览器入口，dist/Kwiz-unsigned.ipa 约 203 KB。scripts/recognize.swift、scripts/match.py 从扫描件生成结构化题目。private-site 独立部署仅所有者可访问的题库，支持错题重练、更新和手动整库同步。涉及 .gitignore、README、docs 下 IOS、SYNC、QA、Kwiz-PRD、ROADMAP 与 tests/private-sync.mjs。

发布成功。1776 道通过数据格式检查，289 条候选未纳入。未逐题校对，可能存在 OCR、分页和答案错配。隔离浏览器通过答错、重载和重练；模拟存储通过隔离与冲突检查；IPA 无题册图片。待真机、线上双设备验证。旧数据请先完整备份，在网页恢复后更新题库。读取云端会替换本地记录。

## 2026-12-25 · 个人生化版 0.6.3

为对照学习三份资料，scripts/bio.py、bio.cjs、bio.js 生成个人网页和专题索引，ios/build.sh 可选打包，ios/Kwiz.swift 允许读取包内页面资源。.gitignore 排除个人产物，README 和 docs 下 IOS、QA、ROADMAP、Kwiz-PRD 同步更新。
隔离 Chrome 通过专题切换、放大和阅读恢复，IPA 804 张原页归档校验通过。未逐题录入或真机验证。旧题库无需迁移，更新前导出备份，阅读位置单独本地保存。

## 2026-12-25 · iPhone 0.6.2（2）

修复网页视图受安全区限制导致上下露出系统底色的问题。ios/Kwiz.swift 将视图延伸至屏幕边缘并同步状态栏主题，ios/bridge.js 和 ios/build.sh 为控件保留安全间距。重建 dist/Kwiz-unsigned.ipa，更新 docs 下 IOS、Kwiz-PRD、ROADMAP、QA 及两张 iPhone-0.6.2 截图。
隔离的 iOS 27.2 模拟器首页浅色和深色通过，IPA 归档、Info.plist、ARM64、SDK 27.3 及未签名状态已核对。待 27.3 真机复测。无数据迁移，先导出完整备份，同团队同标识覆盖安装，必要时导入恢复。

## 2026 年 12 月 25 日 · iPhone 0.6.1

- 为方便 iPhone 离线刷题，新增 ios/Kwiz.swift、ios/bridge.js、ios/build.sh，复用本地单文件资源，通过系统文件选择器导出模板与备份。生成 dist/Kwiz-unsigned.ipa。README.md、docs/IOS.md、docs/Kwiz-PRD.md、docs/ROADMAP.md 和 docs/QA.md 记录构建、迁移与验收。
- Xcode 27.3 编译，解包核实 ARM64、平台 iOS、SDK 27.3、最低目标 17.0，codesign 确认没有签名。ZIP、Info.plist、脚本语法通过。独立 iOS 27.2 iPhone 17 模拟器安装启动成功，见 [首页截图](docs/iPhone-preview.png)。
- 未在签名后的 iOS 27.3 真机验证，文件往返、重启持久化待测。App 与浏览器分开存储，未接入云同步。迁移先下载完整备份再在手机恢复，覆盖前保留手机原记录。未改动用户题库。

## 2026 年 12 月 23 日 · 私人同步开发中

为支持电脑关机后手机继续使用，注册私人 Sites 项目并添加 cloud/ 工作目录、整库上传读取和版本冲突保护草稿。同步更新 README.md、docs/SYNC.md、docs/Kwiz-PRD.md、docs/ROADMAP.md 和 docs/QA.md。语法、打包及 Worker 模块入口校验通过。尚未配置 R2 或部署，未实测跨设备同步。本地版未改动，原数据无需迁移，未来首次使用按同步说明从完整备份恢复。

## v0.6 · 2026 年 12 月 23 日

### 本轮交付与接续说明

- 已接续原有实现并保留 Grok 增加的保存筛选、固定试卷和易错提示。常用入口仍为 [index.html](index.html)。另提供 dist/Kwiz.html，可单独复制到空目录离线运行。两者的学习记录都留在各自浏览器存储中，换入口前先下载完整备份。
- 浏览器后退曾直接离开应用。navigation.js、app.js 和 index.html 现支持在同一页面会话内找回筛选、勾选、页码、滚动位置及限时考试进度。先处理弹窗和未保存编辑。离开已完成练习后，首页可继续下一组，回顾不会再次判分。刷新后保留已保存的答题进度，之前的界面快照可能回到首页。
- 解决直接双击打开时部分浏览器无法下载邻近文件的问题。scripts/portable.cjs 把五份模板编入 templates.js，并把网页资源、字体与授权声明写入独立 HTML。template.json 改用独立数学样题，首次导入不会与预置题重复。import.js、editor.js 增加题图解码检查、冲突字段保留和额外选项确认，避免校对后误丢内容。
- 调整 style.css、study.css 的筛选框和窄屏按钮，修正 reflection.js 的重练按钮朗读名称。README.md、docs/Kwiz-PRD.md、docs/ROADMAP.md、docs/QA.md 同步使用方法、排期、边界、打包和检查命令。

### 最终验证

| 范围 | 结果 |
| --- | --- |
| 常规回归 | tests/regression.cjs 在原入口和空目录内的独立 HTML 各跑 Chrome、WebKit、Firefox，每种组合 29 / 29，通过 174 次。真实下载并逐字节核对五份模板，检查大图备份、错误恢复和前进后退。 |
| 触屏模拟 | tests/mobile.cjs 在两个入口各跑 Chrome 和 WebKit。连续触屏作答 10 题，刷新、横竖屏切换和退出续练后，记录与成绩正确。手机和平板筛选框实际高度至少 40 像素。 |
| 自动可访问性 | tests/accessibility.cjs 在两个入口各扫 78 个状态，axe-core 4.14.1 未报告违规。另在本机隔离 Chrome 的 Lighthouse 桌面检查中，导航和答错反馈快照的无障碍分数均为 100。 |
| 文件检查 | Node.js 语法、相对链接、独立文件资源、SVG、XLSX 压缩包与两张工作表重读均通过。Playwright 1.66.1 使用独立临时上下文，无须个人浏览器数据。 |

以上结果来自模拟与受控数据。尚未验证真机 Safari、读屏器、实体键盘与输入法、Excel 桌面客户端和真实整章带图资料。完整备份替换整库，不合并多份学习记录。浏览器清理、隐私模式和空间限制仍可能影响持久化。继续开发时从 [版本路线](docs/ROADMAP.md) 和 [复跑说明](docs/QA.md) 进入，修改应用或模板后重新运行 `node scripts/portable.cjs`。

### 作答复盘

- 长期笔记难区分同一道题每次失误的原因。新增单次错因分类、说明、按错因去重重练和逐题用时。可在反馈、回顾和最近作答补记。没有解析时可原位补充，解析随题目导出，单次错因只进入完整备份。涉及 reflection.js、practice.js、reports.js、written.js、manage.js、study.css、index.html、app.js、ui.js、knowledge.js、storage.js。
- 新增可选 times、attemptIds、duration、reason、reflection。旧成绩不猜测作答耗时或历史关联。tests/regression.cjs 在三个浏览器分别验证同题两次错因独立、补自评后关联、重练去重和公式解析。另用原 v0.4 页面实际作答并导出备份，分别在 Chrome、WebKit 和 Firefox 空白环境恢复核对题号、错题本、多选草稿和继续判分。未访问用户浏览器。

### 整理与导出选题

- 逐题维护标记费时，完整备份又包含私人作答。现在可以跨页勾选后统一添加或移除标签、标记易错和收藏。筛选支持「错题本或易错」并集，以及任一标签或全部标签。保存筛选时保留组合条件，重新匹配时不改写当前题库的筛选。无到期题时可直接练习新题。
- 「导出题目」只取勾选题，未勾选时取所有匹配题，生成可再次导入的 JSON 数组。保留题图、答案和解析，排除个人标记、笔记、知识卡、历史和排期。已调整手机操作行和小屏抽题数字显示。涉及 index.html、manage.js、organize.js、practice.js、storage.js、style.css。
- 沿用题目的 tags、hard、star，保存的筛选可多出 tags 和 allTags。旧数据无需迁移，批量操作前可下载完整备份。tests/regression.cjs 新增筛选重算、标签去重、跨环境导出与导入、390 像素提示与按钮不重叠检查。Chrome、WebKit、Firefox 各通过 23 组。项目说明同步到 README.md、docs/Kwiz-PRD.md、docs/ROADMAP.md、docs/QA.md。

### 带图题库的本地保存

- 分存前，11 张 400×400 的测试图在 Chrome、WebKit 和 Firefox 均因本地存储配额无法写入。改为先在 IndexedDB 写入图片，再发布引用。相同图片只存一次，答题进度仍在 `kwiz1`。同样数据复测均写入成功，独立测量中主记录从 805 万至 831 万字符降到 1,459 字符，图片另计。涉及 attachments.js、storage.js、app.js、index.html、style.css、ui.js、editor.js、import.js、manage.js、practice.js。
- 打开旧库不会自动改写数据。新增、编辑、批量修改或恢复时，题图的编码长度合计超过 128 Ki 字符才分存。使用本地 [idb-keyval](https://github.com/jakearchibald/idb-keyval) 6.3.0，vendor/idb-keyval/ 保留未改动的 UMD 文件、署名与 Apache 2.0 许可。无法使用数据库时尝试原来的内嵌方式，失败则保留原库和预览。缺图时暂停保存、提供重试及可读内容导出，完整恢复需使用此前下载的完整备份。
- 备份文件继续内嵌题图。迁移时用「下载完整备份」，单拷本地存储键无法还原图片。大图库仍受设备空间、内存、浏览器隐私策略及清理影响。tests/regression.cjs 已在三种浏览器验证图片去重、刷新、空白环境恢复、逐张原图比对、缺图保护、降级和主记录失败回滚。

### 接续验证与兼容

- 接手时保留 v0.5 的保存练习、试卷版本关联和易错提示。用独立临时浏览器打开本地 index.html，Chrome、WebKit、Firefox 各通过原有 15 组检查，已覆盖下方 v0.5 记录中受环境限制的两组。未读取或修改个人浏览器资料。
- 目标是走通策划书第 1 节的查知识卡、按考法加练、回原题。延续 `kwiz1` 和 `{kwiz:1,data}` 备份格式，旧数据无需转换。更新前建议从首页「备份与恢复」下载完整备份，回退旧代码时使用升级前的备份。

### 知识卡与考法

- 以前需要退出练习才能编辑知识笔记。现在从解析、逐题回顾或知识库直接查看和编辑知识卡，支持核心结论、解题步骤、易混点、资料出处、关联题进度、按考法和错题练习。编辑过程中误按关闭或 Esc 会保留草稿并给出选择。涉及 index.html、app.js、knowledge.js、style.css、study.css、ui.js。
- 练习优先加练同考法，其次同题型，再选同知识点其他题。去除本组与已加练题，完成后回到原题号和原滚动位置。未提交任何题的记录不再显示「自评 0 / 0」。涉及 practice.js、reports.js。
- 编辑器、搜索、Markdown、CSV、TSV、XLSX 和 JSON 增加可选「考法」。校对超大题图时不再保留超限数据。涉及 editor.js、manage.js、import.js、tables.js、markdown.js、template.md、template.csv、template.xlsx。
- storage.js 新增可选 `questions[].method` 和 `cards`。知识卡按题库名与知识点名匹配，未编辑时沿用在用题目中第一条非空旧笔记。保存后独立读写，不改写每道题的导入原文。不同题库的同名知识点分开，整组归档后恢复可重新看到卡片。
- tests/regression.cjs 新增卡片加练、125 题跳转和多页写入冲突。Chrome、WebKit、Firefox 各通过 18 组测试，Excel 模板已重新打开核对两表并导入五种题型。窄屏检查使用模拟视口，未在真机或 Excel 客户端验证。

## v0.5 · 2026 年 12 月 23 日

### 离线界面与进度

- 为减少选题和找回进度的操作，首页按未完成、到期和新题推荐入口，展示近 7 天学习和题库进度。桌面练习并列显示题目、反馈和答题卡，手机保留底部操作。加入深色模式、答题字号、存疑、跨页勾选和多组暂停切换。涉及 index.html、kwiz.svg、desk.svg、style.css、study.css、app.js、ui.js、manage.js、practice.js。
- 大题单原来每次输入都重建所有题号。答题卡改成每段最多 60 题并可按题号跳转。自评题的草稿内容变化不再反复刷新整张答题卡。5,000 道合成题在同一台 Mac 上一次测量，10 次连续输入约从 242 毫秒降到 24 毫秒。实际耗时取决于设备和本地数据量。
- 导入增加文件拖放、粘贴、分组处理、行号和逐行修正，支持独立自评题示例和 Excel 模板。新增计时交卷、补自评、逐题回顾、标记过滤和错题重练。涉及 tables.js、markdown.js、import.js、editor.js、written.js、reports.js、template-written.md、template.csv、template.xlsx。
- 用本地 [Temml](https://github.com/ronkok/Temml) 0.14.1 渲染公式，图标来自 [Lucide](https://github.com/lucide-icons/lucide) 1.95.0。分发文件和授权保留在 vendor/temml 与 vendor/lucide。无需联网或构建。
- storage.js 新增完整性校验、写入失败和多标签页冲突提醒。旧题目索引和历史摘要继续保留，新增逐题报告和暂停题单。历史摘要没有的选项和草稿无法补回。用 tests/regression.cjs 检查导入、判分、复习、续练和异常存储，说明见 README.md、docs/Kwiz-PRD.md、docs/ROADMAP.md 和 docs/QA.md。

### 保存练习

- 常用筛选每次都要重选。题库和复习页增加「保存练习」：筛选在下次开始时按当前题库重算，试卷固定题目和顺序。新版本替换原题后，试卷改指向新题；归档的题在开练时跳过并提示。首页可直接开始。涉及 manage.js、editor.js、app.js、storage.js、style.css。
- 旧数据没有保存练习字段，打开后按原题库继续。新备份包含这些练习。恢复仍整份覆盖。

### 作答提示

- 按产品规则，最近 5 次错了至少 2 次时提示标易错；错题本中的题连续答对两次后提示移出。只提示，不自动改标记。涉及 practice.js。

### 补记

- 此前代码已包含逐行修正导入、题图、公式预览、简答和计算题自评、限时交卷，以及客观题与自评分开统计。本次补入路线、策划和回归说明，避免后续重复实现。涉及 import.js、editor.js、ui.js、written.js、practice.js、reports.js。

### 验证

- 已用 node --check 检查 storage.js、manage.js、editor.js、practice.js、app.js 和 tests/regression.cjs 的语法。
- 新增回归「保存筛选会重算，试卷跟随新版本并跳过归档」和「连续答错提示易错，连续答对两次后可移出错题本」。本环境启动 Chrome 与 Playwright Chromium 时，Mach 端口被拒绝，两组都还没在浏览器里跑完。
- 真机 Safari、带图的整章遗传学题面核对，以及长期排期，仍待验证。

## v0.4 · 2026 年 12 月 23 日

### 题库维护

- 为方便修正导入题目，新增手动录题、编辑、查重、全选、批量加入或移出错题本、归档与恢复。题干、选项、答案变化时保留历史版本，避免旧作答对应到新答案。涉及 manage.js、app.js。
- 修复按钮内的 matches 与浏览器元素方法重名导致全部练习或随机抽题启动失败的问题。改用 filteredIds，分开处理练习所选和全部练习。
- 保留原有 kwiz1 本地存储和题目索引。已归档及旧版本继续占用本地空间，完整备份数量包含这些条目。旧版数据直接沿用，建议升级前先备份。

### 日常练习

- 为减少每天重新筛题的步骤，首页及复习页增加到期、未做、错题本、易错入口。判分后将复习日期写入题目。旧版最后答错且无排期的题直接进入待复习。涉及 practice.js、manage.js 和 app.js。
- 练习时隐藏全局导航，保留保存退出与答题卡，调整窄屏选项和底部操作区。涉及 index.html、study.css。

### 文档

- 根目录新增 README.md、AGENTS.md 和 CHANGELOG.md，新增 docs/ROADMAP.md、docs/QA.md，同步 docs/Kwiz-PRD.md 的即时判分、题目版本、排期规则。以后改动与说明一同维护。

### 验证

- 隔离 Chrome 环境已验证新建、勾选练习、全部练习、随机抽题、批量加入错题本、归档与恢复、修改题干后旧作答回看。
- 已检查答错次日和再答对三天后的排期。构造完整备份后修改测试数据并恢复，刷新后排期、历史版本、当前题选择和判分均保留。
- 在 Chrome 386 像素宽内嵌视口检查首页、题库、复习、知识库、统计、练习，均无横向溢出。真机 Safari 和长期排期仍待验证。

## v0.3 补充 · 2026 年 12 月 23 日

- 按单题即时反馈需求，普通单选和判断点选后直接判分，多选确认后判分。原位显示误选、漏选、解析和下一题。考试保留交卷后判分。涉及 app.js、practice.js、index.html。
- Chrome 验证单选错误、多选正确、判断题及考试隐藏答案。

## v0.3 · 2026 年 12 月 23 日

- 为支持整套练习，引入答题卡、跳题、草稿、交卷和逐题回顾，可重练错题、补做未答。增加键盘操作、个人笔记、完整备份与恢复。涉及 practice.js、app.js、index.html。
- Chrome 验证考试、重练、跳转及恢复选项。考试采用自由时长。

## v0.2 补充 · 2026 年 12 月 23 日

- 增加 PDF 经 AI 整理为 Markdown 的提示词、模板、导入与预览。涉及 markdown.js、template.md、app.js、index.html。
- Chrome 验证多行解析、异常行提示和重复导入。公式保留文本。

## v0.2 · 2026 年 12 月 23 日

- 为降低导入门槛，增加 XLSX 和 CSV 导入、模板、知识笔记编辑、按知识点统计与最近作答。涉及 tables.js、template.csv、app.js、index.html。
- Chrome 验证样例表格读取、查重、笔记保存和正确率统计。

## v0.1 · 2026 年 12 月 23 日

- 搭建静态网页，加入遗传学和生物化学示例、JSON 导入、筛选、随机组题、判分、解析、错题本、同类加练和本地续练。涉及 index.html、app.js。
- 首轮使用脚本验证核心逻辑，浏览器验证在后续版本完成。

## 产品策划 · 2026 年 12 月 22 日

- docs/Kwiz-PRD.md 初稿记录用户场景、题库结构、练习路径和验收用例。
