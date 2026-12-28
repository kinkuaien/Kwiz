# Kwiz 同类工具与技术选型

## Kwiz 0.13.2 · 2026-12-28

安卓手机横屏沿用项目已有的 HD 首页分层样式。在同一台 WebView 113 模拟器上复现并修复重复绘制。保留原有网页布局和 Android 系统组件，不额外引入渲染库。

## Kwiz 0.13.1 · 2026-12-28

[同类 WebView 容器的窗口遮挡反馈](https://github.com/tauri-apps/tauri/issues/15521) 与本次小窗实测表现一致。按 [Apple 的 UIKit 布局说明](https://developer.apple.com/videos/play/wwdc2025/282/) 使用支持转角避让的安全区。窄屏答题工具需要保留横向可用宽度，因此采用纵向避让。对照本机 SDK 的 `UIView.LayoutRegion` 声明，在 iPadOS 27.2 模拟器测到常规顶部安全区为 32 点，窄窗口避让后为 75 点。使用 [XCUIDevice.orientation](https://developer.apple.com/documentation/xcuiautomation/xcuidevice/orientation) 测试旋转，无额外依赖。

## Kwiz 0.13.0 · 2026-12-28

本轮先查 GitHub 的原生容器、平板自适应和账号管理项目，结合平台文档检查实现方式。以下项目用于选型和交互参考，未引入第三方登录服务、远程签名或新的运行库。

| 参考 | 对 Kwiz 的取舍 |
| --- | --- |
| [Android 自适应布局示例](https://github.com/android/adaptive-apps-samples) 和 [窗口尺寸分类](https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes) | 按当前窗口而非固定方向切换单栏和双栏。阈值根据现有题面和答题卡实测确定 |
| [HtmlBox](https://github.com/luo173176/HtmlBox) 与 [官方本地网页加载指南](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) | 复用单文件网页，在安装包中隔离本地入口，保留现有云端站点与备份格式 |
| [Android 原生通信](https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge) 与 [深色主题](https://developer.android.com/develop/ui/views/theming/darktheme) | 使用指定源的消息端口，只传递切换、外观、导出等有限操作。系统模式改变时保留作答 |
| [UIKit 的 UIGlassEffect](https://developer.apple.com/documentation/uikit/uiglasseffect) 和 [Stay Liquid](https://github.com/alistairheath/stay-liquid) | 容器已经使用 UIKit 和 WKWebView，直接复用系统材质和现有导航状态，保留网页回退 |
| [Apple 窗口调整指导](https://developer.apple.com/documentation/technotes/tn3192-migrating-your-app-from-the-deprecated-uirequiresfullscreen-key) | iPhone 和 iPad 沿用原应用标识。iPad 启用四个方向，不强制独占全屏 |
| [Better Auth 会话管理](https://better-auth.com/docs/concepts/session-management)、[Cookie 属性](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) 与 [Chrome 有效期上限](https://developer.chrome.com/blog/cookie-max-age-expires) | 保留现有 SQLite、邀请码和账号数据，使用滚动续期、独立会话和设备撤销 |
| [OWASP 认证建议](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) | 6 至 12 位是本项目按用户要求设置的范围，短于通用安全建议。注册与改密拒绝超长输入，保留限流、原密码校验和会话失效机制 |

## Kwiz 0.12.2 · 2026-12-28

本轮先在 GitHub 按「题库、错题本、单文件刷题、OCR 校对」及英文同义词查找现有实现，再对照学习与考试产品的公开说明。下列比较基于仓库、公开文档和部分源码。没有运行外部产品的收费功能，也没有移植其源代码、图像或题目。测试结果仅适用于 [本项目](QA.md)。

## 练习与复习

| 参考 | 留下的设计 | 在 Kwiz 的处理 |
| --- | --- | --- |
| [Question-bank-practice](https://github.com/PointQi/Question-bank-practice)，MIT | 导入、练习、小测、考试和错题本 | 保留现有网页和 iPhone 端，练习与考试共用一份选题条件 |
| [html-quiz-tool](https://github.com/Teympodi/html-quiz-tool)，MIT | 单文件使用、错题和数据导出 | 保留离线 HTML 与备份兼容，题册原页只通过账号服务按需获取 |
| [Anki 学习手册](https://docs.ankiweb.net/manual/studying) | 区分待复习和新内容 | 首页优先续练，完成后优先安排到期题，再做新题。沿用 Kwiz 的复习规则 |
| [Bluebook 考试工具](https://bluebook.collegeboard.org/students/tools) | 标记存疑、排除选项、定位跳过的题目 | 答题卡筛选未答与存疑，交卷前不显示正确性，乱序后按原始选项恢复排除记录 |
| [UWorld 专题报告](https://legal.uworld.com/blog/bar-review/mbe-qbank-reporting-updates-simplified-reports-with-more-flexibility/) | 从专题表现直接开始针对性重练 | 统计可查看薄弱专题，选择具体日期后重做当日错题 |

## 阅读、校对与同步

- [Readest 跨端进度问题记录](https://github.com/readest/readest/issues/4198)描述了阅读中和退出阅读后查看进度的差别。针对 Kwiz 的三本资料，本轮在成功显示页码后短暂合并连续翻页，关窗或切入后台时保存，按书处理设备间变化。
- [ocr-gt-tools](https://github.com/UB-Mannheim/ocr-gt-tools) 采用 AGPL-3.0，提供扫描文本对照录入的参考。Kwiz 已经有题目结构和输入校验，复用既有编辑器处理识别候选，保留原页与人工确认。
- [Automerge](https://github.com/automerge/automerge) 采用 MIT，是多端并发编辑的候选方案。现有账号数据、旧版备份与按题统计已用完整 JSON 保存。此次保留条件写入及版本标记，补齐题号、练习和作答之间的关联。没有引入新存储协议或额外的托管服务，并发修改同一字段仍需留意。
- [Cloudflare Worker 路由](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)和[静态资源绑定](https://developers.cloudflare.com/workers/static-assets/binding/)提供现有托管服务可使用的原页访问方式。全部请求先经 Worker 核对会话和所属账号，只有通过校验的请求能按书号和页码读取绑定资源。服务费用沿用已有账户规则。
- iPhone 的加载失败处理参考 [Capacitor 7.4.4 的 WebView 委托](https://github.com/ionic-team/capacitor/blob/7.4.4/ios/Capacitor/Capacitor/WebViewDelegationHandler.swift)。沿用现有 WKWebView 和原生文件桥接，新增慢网提示、重试和进入本地版的路径。保持原应用标识及本机数据目录。

## 随包依赖

本轮沿用 [Lucide 1.95.0](https://github.com/lucide-icons/lucide)、[Temml 0.14.1](https://github.com/ronkok/Temml) 和 [idb-keyval 6.3.0](https://github.com/jakearchibald/idb-keyval)。各自的发行文件与授权说明保存在 `vendor/`。浏览器测试工具与 Wrangler 只用于开发验证和发布，不进入 iPhone 安装包。
