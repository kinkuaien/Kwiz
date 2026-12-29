# Kwiz 安卓版

## Kwiz 0.13.3 · 2026-12-29

公开安装包使用独立应用标识，启动后直接打开本地示例题库。可自行导入题库，进度只保存在本机。换设备或卸载前请先导出备份。 包名为 app.kwiz.community 和 app.kwiz.community.hd。签名目录为 ~/.android/kwiz-public-signing/。

> 以下为原版开发记录。公开版不提供托管服务、正式题库或安装包。构建方式见[项目首页](../README.md)。

## Kwiz 0.13.2 · 2026-12-28

| 版本 | 安装包 | 应用标识 | 适用场景 |
| --- | --- | --- | --- |
| Kwiz | 下载手机 APK | `app.kwiz.personal` | 安卓手机。平板和大屏也能按窗口宽度调整 |
| Kwiz HD | 下载平板 APK | `app.kwiz.personal.hd` | 安卓平板、横屏、折叠屏和分屏。优先采用平板导航 |

两个文件是签名完成的独立 APK，构建号 15，最低 Android 8.0（API 26），目标 API 36。应用依赖设备上的 Android System WebView。旧设备应先更新 WebView，系统版本相同也可能有不同的网页能力。两个版本可同时安装。它们分别保存游客记录、本地导入内容和登录状态。需要共享题库、练习和错题时，在两个 App 内登录同一个账号。

[手机竖屏](previews/Android/Kwiz%200.13.2.png) · [手机横屏](previews/Android-Landscape/Kwiz%200.13.2.png) · [手机错题与解析](previews/Android-Grade/Kwiz%200.13.2.png) · [平板横屏](previews/Android-HD/Kwiz%20HD%200.13.2.png) · [平板双栏答题](previews/Android-HD-Study/Kwiz%20HD%200.13.2.png)

### 安装和更新

1. 选择对应的 APK，在系统文件管理器中打开。系统若询问是否允许从该来源安装，只对可信来源临时允许。安装完成后可关闭该授权。
2. 直接打开 App。首页可先用游客练习，也可以选择「登录」。默认勾选「保持登录」。点自己的账号名进入「账号与设备」，可修改密码、退出指定设备或退出其他设备。
3. 平板宽窗口左侧是导航栏，练习时右侧是可跳题的答题卡。窗口变窄时切换为底栏和独立答题卡入口。系统返回键先处理弹窗或编辑，练习中保存退出，首页返回桌面。
4. 冷启动会连接私人云。断网或连接太慢时可以选择「打开本地版」。原有本地题目仍在。恢复联网后点「返回云题库」。本地独立版的进度单独保存，账号页内临时离线作答的变更会在重连后补传。
5. 从「备份与恢复」把 JSON 保存到系统文件选择器中的指定目录。更换版本类型、卸载、清理应用数据或迁移设备之前，请先检查同步并导出完整备份。恢复文件会替换当前入口的数据。账号下恢复还会同步到其他设备。
6. 后续下载同一包名、同一证书签名且版本号更高的 APK，直接覆盖安装。出现签名冲突时先核实文件来源并保留旧版数据。

### 开发与构建

需要 Node.js、JDK 21、Android SDK Platform 36、Build Tools 36.0.0 和系统 zip 工具。设置 `JAVA_HOME` 和 `ANDROID_HOME`。本机 SDK 位于 `/opt/homebrew/share/android-commandlinetools`。

```bash
bash android/build.sh
node scripts/check-android.cjs
node tests/android-loading.cjs
```

构建脚本从 `index.html` 和 `ios/build.sh` 读取产品版本和构建号。通过 SDK 的 aapt2、D8、zipalign 和 apksigner 生成两个 APK。系统权限清单仅含联网权限。通过系统文件选择器导入和导出，不申请广泛文件读取权限。单次桥接导出上限 64 MiB。更大的文件可同步后在网页版导出。

正式签名目录默认为 `~/.android/kwiz-signing/`，其中的密钥库和口令均需保留。请将整个目录单独加密备份，不要加入项目、对外分享或放入安装包。可以用 `KWIZ_SIGNING_DIR` 指向原签名目录。首次创建全新签名时使用 `bash android/build.sh --init-key`。已经交付的应用更新必须沿用原签名。

正式版仅加载现有私人云站点和 APK 内置的本地入口，关闭文件协议读取、混合内容、第三方 Cookie 和系统备份。页面通信使用指定源的消息通道。导入文件、设备上的会话与云端数据边界见 [账号与同步](SYNC.md)，实测情况见 [回归检查](QA.md)。
