# Kwiz 百题斩

个人刷题与复习工具。网页可直接离线使用，手机和平板在应用内答题。自托管账号服务后，题库、练习进度和错题本可跨设备同步。

![安卓 HD 双栏练习](docs/previews/Android-HD-Study/Kwiz%20HD%200.13.2.png)

[下载安装包](https://github.com/kinkuaien/Kwiz/releases/latest) · 安卓手机与 HD 提供签名 APK，iPhone 与 iPad 共用未签名 IPA。

## 快速开始

下载本仓库并解压，用浏览器打开 `index.html`。内置 10 道示例题。点击「导入题库」可使用自己的资料，模板见 [Markdown](template.md)、[CSV](template.csv)、[JSON](template.json) 和 [Excel](template.xlsx)。

使用 Node.js 24 或更新版本生成可单独拷贝的 `dist/Kwiz.html`，并运行基础测试。

```sh
node scripts/portable.cjs
node --test tests/merge.cjs tests/session.mjs
```

## 客户端

| 目录 | 构建 | 说明 |
| --- | --- | --- |
| [android](android) | `bash android/build.sh --init-key` | 首次创建自己的签名。以后运行 `bash android/build.sh`。使用 JDK 21、Android SDK 36 和 Build Tools 36.0.0 |
| [ios](ios) | `bash ios/build.sh` | 需 macOS 和 Xcode 27.3，生成 iPhone 和 iPad 通用未签名 IPA，安装需自有签名 |
| [independent](independent) | `node independent/build.cjs` | 自托管账号与同步服务，使用 Cloudflare Workers 和 Durable Objects |

公开版中 `kwiz.example.invalid` 是占位域名。公开安装包默认启动本地版，不连接私人服务。部署后将源码、校验脚本和测试里的占位域名统一替换为自己控制的 HTTPS 主机名，然后重建客户端。发布自己的应用时请同时设置独立的应用标识和签名。

## 在本机测试同步

先生成离线文件，安装 Wrangler 4、Playwright，并确保 Chrome、lsof 和 wrangler 命令可用。以下命令只在回环地址启动临时测试服务，关闭后清理测试数据库。

```sh
npm install --no-save --package-lock=false playwright wrangler@4
PATH="$PWD/node_modules/.bin:$PATH" bash tests/local-cloud.sh
```

默认构建使用示例题。桌面和手机两个独立浏览器环境会测试注册、邀请码复用限制、登录、双向同步、权限隔离与退出。测试账号和口令只供本地回归使用。

## 自托管

1. 在 `independent/wrangler.jsonc` 设置自己的服务名。按需统一替换 `demo_owner`。首次部署前完成设置。
2. 在项目根目录运行 `node scripts/portable.cjs` 和 `node independent/build.cjs`。默认只生成示例题和空静态资源目录。
3. 在 `independent` 目录用 Wrangler 的秘密变量管理功能配置下表各项，保持值私密。首次部署可先建立空 Worker。不要把口令或秘密变量写进源码、提交或问题反馈。
4. 使用 `wrangler deploy --keep-vars` 部署。首次登录管理员账号后修改临时密码。注册新用户需独立邀请码。

| 秘密变量 | 自行生成的内容 |
| --- | --- |
| ACCESS | 随机生成的服务端秘密字符串 |
| SALT | 管理员独立的随机盐字符串 |
| FIRST | 以临时密码拼接 ACCESS 为输入、SALT 为盐，使用 PBKDF2-HMAC-SHA256 迭代 100000 次，输出 32 字节的小写十六进制 |
| INVITES | 每个随机邀请码的 SHA-256 小写十六进制摘要，以英文逗号分隔 |

具体格式见 [本地临时配置生成代码](scripts/local-cloud.cjs)。历史适配器 `cloud/`、`private-site/` 依赖可信身份网关及自行配置的托管项目，不能直接将它们暴露到公网。当前服务入口为 `independent/server.mjs`。

## 资料与隐私

本仓库提供 Kwiz 0.13.3 的公开源码快照。未附带私人题库、书籍、OCR 输出、用户数据、生产配置、签名、历史安装包或旧 Git 记录。请将个人资料、备份和签名目录保存在仓库外。

原书索引、校对和识别脚本保留在 [scripts](scripts)。原版的专用课程构建仅适用于与原有结构匹配且有权使用的资料，需要自行准备 `dist/Bio/` 下的 bank.json、review.json 和 pages，调整静态目录并显式设置 `KWIZ_INCLUDE_COURSE=1`。通用用户可直接在界面导入题库。

[更新记录](CHANGELOG.md) · [产品说明](docs/Kwiz-PRD.md) · [测试](docs/QA.md) · [技术选型](docs/REFERENCES.md) · [第三方依赖与许可](vendor)

## 开发维护

[工程约定与验收](CONTRIBUTING.md) · [当前任务与交接](HANDOFF.md)
