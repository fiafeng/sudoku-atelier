# 数独工坊 · uni-app 版本

这是数独工坊的 uni-app 移动端实现，使用 Vue 3 + Vite + uni-app，目标端为 **H5、微信小程序、App**。本仓库只包含 uni-app 版本；Web 主版不在本仓库中。

uni-app 版复用了 Web 主版的核心生成、变体规则、逻辑推理与种子数据。

在线 H5：<https://fiafeng.github.io/sudoku-atelier/>

源码仓库：[GitHub](https://github.com/fiafeng/sudoku-atelier) · [Gitee 镜像](https://gitee.com/fiafeng/sudoku-atelier)

| 首页 | 定制题目 |
| --- | --- |
| ![首页](screenshots/home.png) | ![定制题目](screenshots/generator.png) |

| 战绩统计 | 我的题库 |
| --- | --- |
| ![战绩统计](screenshots/stats.png) | ![我的题库](screenshots/library.png) |

| 每日一题 | 导出与分享 |
| --- | --- |
| ![每日一题](screenshots/daily.png) | ![导出与分享](screenshots/export.png) |

| 深色模式 + 规则范围 | 色弱友好配色 |
| --- | --- |
| ![深色模式规则范围](screenshots/dark-rule-scope.png) | ![色弱友好配色](screenshots/colorblind.png) |

逐步推理与窗口数独示例：

| 逐步推理 | 窗口数独 |
| --- | --- |
| ![逐步推理](screenshots/walkthrough.png) | ![窗口数独](screenshots/window.png) |

规则速查、候选解释与全量备份：

| 规则与候选解释 | 数据备份与恢复 |
| --- | --- |
| ![规则与候选解释](screenshots/rule-guide.png) | ![数据备份与恢复](screenshots/backup.png) |

H5 宽屏双栏与居中弹窗（手机端仍为底部抽屉 / 全屏推理）：

| H5 桌面双栏 | 设置弹窗 |
| --- | --- |
| ![H5 桌面双栏](screenshots/desktop-two-column.png) | ![H5 居中设置弹窗](screenshots/desktop-sheet.png) |

逐步推理弹窗：

| H5 居中推理弹窗 |
| --- |
| ![H5 居中推理弹窗](screenshots/desktop-walkthrough.png) |

## 当前功能

- 六档难度：入门、简单、中等、困难、专家、极限。
- 标准数独与四种可叠加规则：对角线、马步、国王、不连续。
- 四种专项变体：窗口、锯齿、连续、杀手。
- 极限杀手不使用单格笼，避免单格笼的和直接等同于已知数。
- 手机紧凑布局：计时与暂停并入标题区，功能入口压成单行；数字键盘改为单行，游戏区、输入区和操作按钮可在常见手机首屏内完整显示。
- 规则与候选解释：一键查看当前玩法的规则速查，并展开选中空格中每个候选数被排除的直接原因（同行/同列/同宫/窗口/锯齿区域/对角线/马步/国王/不连续/连续白点）。
- 逐步推理中的手动填写标记：当前确认盘面中手动填写的数字会在推理面板标题下方列出，并在棋盘上以青色数字和角标标出。
- 全量数据备份与恢复：导出当前对局、题库、战绩、每日进度和偏好；恢复前先校验备份并二次确认，恢复后覆盖当前数据。H5 可下载 JSON 或复制，App/小程序可复制后粘贴。
- 计时与暂停：实时显示用时，暂停后停止计时并锁定棋盘。
- 题库：自动保存有进度的对局；支持收藏、重命名、删除和重新打开。
- 每日一题：按日期生成同一道题，记录每日连击与最长连击。
- 战绩统计：完成局数、累计用时、提示数、错误数、挑战完成；按难度、规则和组合汇总最佳用时。
- 导入：81 位题面、分享链接、导出 JSON；按所选规则校验唯一解。
- 导出与分享：题目串、可读题面、JSON 下载、分享链接复制。
- 分享链接 v2：压缩专项规则元数据、不再携带答案（打开时按题面和规则求解），同时兼容 v1 旧链接；H5 默认使用当前站点地址，可通过 `VITE_SHARE_BASE_URL` 覆盖。
- H5 桌面体验：窗口宽度 ≥ 1024px 时棋盘与输入区双栏排布；方向键选格、1–9 填数、N 笔记、Backspace/Delete 擦除、Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z（或 Y）重做。
- H5 PWA：构建时生成 manifest 与 Service Worker，首次在线加载后可安装到桌面并离线打开；离线时仍可生成新题。
- 打印：H5 版可打印当前题目，或按当前生成器设置生成 1–10 题的题集，并选择是否附加答案页。
- 多选批量操作：可一次为多个格子填数、切换笔记或擦除，也可以整行 / 整列 / 整宫选择。
- 色弱友好配色：蓝橙配色与错误、冲突格纹理。
- 自定义已知数数量：生成器可在可行范围内调整已知数数量。
- 棋盘标记：选中格、关联格、同数字格、冲突格、错误提示、对角线、规则范围。
- 专项图形：窗口虚线框、锯齿区域边界、连续白点、杀手笼子和笼和。
- 输入：选格、数字键盘、笔记模式、擦除、自动清理笔记。
- 自动候选数、错误检查、自动检查错误、挑战模式。
- 撤销 / 重做、提示、检查、揭晓答案、完成弹窗。
- 逐步推理：
  - 系统标准解法（原始题面）。
  - 当前确认盘面（当前已填且校验正确的进度）。
  - 上一步 / 下一步 / 下一关键步 / 自动播放。
  - 本步候选数、相关行/列/宫/窗口/笼子高亮。
  - 步骤目录、候选数开关。
  - 反证试探的分支验证路径。
- 深色主题。
- 本地保存当前题目、进度、笔记、题库、战绩和偏好。

## 平台能力与限制

- **H5**：完整实现计时、题库、每日一题、战绩、规则解释、备份恢复、导入导出、分享链接、打印与题集打印。直接打印调用浏览器打印对话框，并生成 A4 版式。窗口宽度达到 768px 时弹窗居中；达到 1024px 时棋盘与输入区双栏。构建会生成 PWA manifest 和 Service Worker，首次在线加载后支持安装和离线使用。
- **H5 宽屏**：窗口宽度达到 768px 时，生成器、设置、提示、规则、备份、说明等底部抽屉改为居中对话框，逐步推理改为居中弹窗并限制棋盘最大宽度；手机端仍保留底部抽屉和全屏推理。
- **微信小程序 / App**：导入、导出 JSON/题面、复制分享链接、备份复制/粘贴、分支规则解释、计时、题库、每日一题、战绩、多选、色弱与自定义已知数都可在运行时使用。H5 的文件下载、PWA 离线、完整键盘操作和打印只在 H5 版提供；App/小程序会保留复制分享链接和粘贴备份的入口。
- 小程序原生分享菜单没有额外配置；应用内提供的是复制分享链接。
- 分享链接指向可配置的公开 H5 地址：H5 默认指回当前站点，App/小程序默认使用 GitHub Pages；链接只携带题面、规则和元数据，打开后按这些信息求解并校验唯一解。可在构建时设置 `VITE_SHARE_BASE_URL`。
- 项目不需要后端，所有数据保存在本机；设置里的“数据备份与恢复”可以导出和恢复全部本地数据。

## 目录结构

```text
.
├─ src/
│  ├─ pages/index/index.vue          主页面与页面编排
│  ├─ components/
│  │  ├─ SudokuBoard.vue             棋盘、候选数、范围高亮、专项图层
│  │  ├─ BottomSheet.vue             通用底部面板
│  │  ├─ WalkthroughPanel.vue        逐步推理面板
│  │  ├─ StatsSheet.vue              战绩统计面板
│  │  ├─ LibrarySheet.vue            题库面板
│  │  ├─ ImportSheet.vue             导入面板
│  │  ├─ ExportSheet.vue             导出、分享、打印面板
│  │  ├─ RuleGuideSheet.vue          规则速查与候选解释面板
│  │  └─ BackupSheet.vue             全量数据备份与恢复面板
│  ├─ core/
│  │  ├─ sudoku-core.js              主 Web 版核心的 ESM 版本
│  │  ├─ sudoku-variant-logic.js     专项变体逻辑
│  │  ├─ sudoku-variant-seeds.js     专项极限种子池
│  │  ├─ sudoku-variants.js          专项变体适配层
│  │  ├─ vendor-sudoku-engine.js     内置 MIT 引擎封装
│  │  ├─ game-api.js                 统一游戏 API
│  │  ├─ overlay.js                  窗口/锯齿/连续/杀手图层数据
│  │  ├─ stats.js                    计时格式、每日配置和统计数据
│  │  ├─ transfer.js                 导入解析、分享链接和打印 HTML
│  │  ├─ saved-game.js               存档校验与存档载荷
│  │  ├─ rule-explain.js             规则速查、候选解释与手动填写识别
│  │  ├─ backup.js                   全量备份构建、校验与摘要
│  │  └─ generate-client.js          H5 生成 Worker 客户端与降级
│  ├─ composables/useH5Keyboard.js   H5 桌面键盘快捷键
│  ├─ workers/generate-worker.js     H5 生成 Web Worker
│  ├─ config.js                      版本与分享基础地址
│  ├─ styles/theme.css               浅色/深色/色弱主题变量
│  ├─ App.vue
│  ├─ main.js
│  ├─ manifest.json
│  └─ pages.json
├─ release/                          Android 安装包与校验值
├─ scripts/
│  ├─ sync-core.mjs                  从本地 Web 主版同步并转换核心模块（可选）
│  └─ build-pwa.mjs                  H5 构建后生成 manifest 与 Service Worker
├─ tests/
│  ├─ unit/logic.test.mjs            纯逻辑单元测试（Node test runner）
│  ├─ h5-smoke.py                    主流程冒烟测试
│  └─ h5-features.py                 功能、桌面、备份与 PWA 冒烟测试
└─ screenshots/                      README 截图
```

## 运行

在仓库根目录下：

```bash
npm install

# H5
npm run dev:h5
npm run build:h5

# 微信小程序
npm run dev:mp-weixin
npm run build:mp-weixin

# App（编译产物需要用 HBuilderX 导入后运行/打包）
npm run dev:app
npm run build:app
```

H5 构建产物在 `dist/build/h5`，微信小程序构建产物在 `dist/build/mp-weixin`，App 构建产物在 `dist/build/app`。

- H5：可直接部署静态文件，或在本地用任意静态服务器打开。
- 微信小程序：把 `dist/build/mp-weixin` 导入微信开发者工具。
- App：把 `dist/build/app` 导入 HBuilderX。

如果 Windows PowerShell 因为执行策略无法运行 `npm`，可以使用 `npm.cmd`，例如 `npm.cmd run build:h5`。

`npm run build:h5` 在完成 uni-app 构建后，会运行 `scripts/build-pwa.mjs`：扫描 `dist/build/h5`、写入 `manifest.webmanifest` 和带资源版本号的 `sw.js`。如果直接运行底层的 `uni build`，不会生成 PWA 文件。Service Worker 只在生产构建注册；本地 `npm run dev:h5` 不启用离线缓存。

分享链接的基础地址：

- H5 未配置时默认使用当前页面的源站和路径，方便部署到任意站点。
- App / 小程序无法推断公开地址，默认使用 `https://fiafeng.github.io/sudoku-atelier/`。
- 构建前可复制 `.env.example` 为 `.env` 并设置 `VITE_SHARE_BASE_URL`，覆盖所有平台。例如：

```bash
VITE_SHARE_BASE_URL=https://example.com/sudoku/
npm run build:h5
```

## Android 安装包

当前版本：`v0.3.0`。

- 文件：[`release/sudoku-atelier-0.3.0.apk`](release/sudoku-atelier-0.3.0.apk)
- GitHub Release：[v0.3.0](https://github.com/fiafeng/sudoku-atelier/releases/tag/v0.3.0)
- 包名：`com.sudokuatelier.app`
- 版本：`0.3.0`（versionCode 300）
- DCloud appid：`__UNI__611F285`
- 签名：DCloud 云端证书
- 支持 CPU：`arm64-v8a`、`armeabi-v7a`、`x86`
- 最低 Android：5.0（API 21）
- 应用图标：数独工坊九宫格图标
- 校验值见 [`release/SHA256SUMS.txt`](release/SHA256SUMS.txt)

这份 APK 通过 HBuilderX 登录账号云端打包生成，应用已关闭 uni 统计。它是测试包，不适合直接提交应用商店；正式发布前需要补充隐私合规配置并使用自己的签名证书。APK 中仍会看到 DCloud 运行时带入的基础权限（网络、存储、设备状态等），当前应用代码不读取这些权限。旧版本 `v0.1.0`、`v0.2.0`、`v0.2.1`、`v0.2.2` 仍保留在 GitHub/Gitee 的 Releases 页面。

使用 HBuilderX CLI 重新打包 Android：

```powershell
# 先登录 HBuilderX，并确保 launcher、app-safe-pack 插件已安装
# 将 <HBuilderX 安装目录> 和 <项目绝对路径> 替换为你的实际路径
& '<HBuilderX 安装目录>\cli.exe' pack --project '<项目绝对路径>' --platform android --android.packagename com.sudokuatelier.app --android.androidpacktype 3
```

- `androidpacktype 3` 表示 DCloud 云端证书；当前新应用已不支持公共测试证书。
- 第一次使用云打包时，HBuilderX 可能提示安装 `launcher` 和 `app-safe-pack` 插件，可以在 HBuilderX 插件市场安装，或使用 `cli installPlugin --name launcher` / `cli installPlugin --name app-safe-pack`。
- 云端打包完成后，HBuilderX 会返回一个临时 APK 下载链接，需及时下载。

## 验证

纯逻辑单元测试：

```bash
npm run test:unit
```

H5 端到端测试（需要 Playwright 和已构建的 H5 产物）：

```bash
npm run build:h5
python tests/h5-smoke.py
python tests/h5-features.py

# 其他浏览器
UI_BROWSER=firefox python tests/h5-smoke.py
UI_BROWSER=webkit python tests/h5-smoke.py
UI_BROWSER=firefox python tests/h5-features.py
UI_BROWSER=webkit python tests/h5-features.py
# Windows PowerShell:
# $env:UI_BROWSER="firefox"; python tests/h5-smoke.py
```

或者使用 npm 脚本：

```bash
npm run test:h5
npm run test:features
```

单元测试覆盖规则速查、候选解释（含“不连续”排除 6/8 的回归用例）、冲突盘面降级、分享链接 v2 与 v1 兼容、备份构建/校验、统计与每日配置。

主流程测试覆盖初始题目生成、填写、撤销/重做、笔记、擦除、提示、规则题生成、规则范围、深色主题、当前确认盘面推理（含手动填写标记）、系统标准解法、反证试探分支、步骤目录和刷新后的本地恢复。

功能测试覆盖手机首屏布局、规则解释面板、H5 宽屏双栏与居中弹窗、键盘填数/擦除/笔记快捷键、计时与暂停、多选批量、色弱主题、自定义已知数、题库收藏/重命名、每日一题入口、近完成题面导入、导出分享链接、打印与战绩记录。Chromium 下还会测试全量备份的导出/恢复，以及 PWA 离线打开和离线生成新题；Firefox/WebKit 会跳过这两个依赖浏览器安装/剪贴板能力的子项。

构建验证：

```bash
npm run build:h5
npm run build:mp-weixin
npm run build:app
```

H5 测试在 Chrome、Firefox、WebKit 中运行；Firefox 的打印对话框会阻塞自动化，因此打印断言在 Chrome 与 WebKit 中执行。微信小程序和 App 已验证能编译出产物，真机运行请在微信开发者工具和 HBuilderX 中检查。当前尚未做微信/App 的自动化真机测试。

## 核心同步

`src/core/` 中的核心文件是从 Web 主版对应模块转换来的 ESM 版本，不是手写第二份数独算法。仓库中的这些文件已经生成好，构建 uni-app 时不需要 Web 主版。

`scripts/sync-core.mjs` 是维护工具：它读取当前仓库上一级目录中的 Web 主版源文件。因此只有本地同时保有 Web 主版时才能执行：

```bash
npm run sync:core
```

脚本会把以下模块转成带 default export 的 ESM：

- `sudoku-core.js`
- `sudoku-variant-logic.js`
- `sudoku-variant-seeds.js`
- `sudoku-variants.js`
- `vendor/sudoku-engine.js`

第三方专项变体引擎的 MIT 许可文件也已保留在 `src/core/vendor-sudoku-engine.LICENSE.txt`。

## 实现说明

- 主页面把规则解释、候选解释、存档校验、备份、H5 键盘、分享配置和生成客户端拆到 `src/core/`、`src/composables/` 与 `src/workers/`；纯逻辑模块可直接用 Node 测试。
- H5 生成题目时优先使用 Web Worker（`generate-worker`），生成期间主线程保持响应；Worker 不可用或被浏览器拦截时自动退回同步生成。App / 小程序仍使用同步生成。
- 规则解释对基础数独和可叠加规则完整展开同行/同列/同宫及特殊规则；专项变体只展开直接同数/白点约束，杀手笼和等由求解器传播的组合约束会显示为“专项约束”兜底，不伪装成完整逻辑证明。
- 候选解释遇到有冲突的盘面时会提示无法计算候选，不会中断规则面板。
- 备份恢复是**覆盖式**恢复：写入前验证完整备份，确认后覆盖当前对局、题库、战绩、每日进度和偏好；重新载入前会暂停自动保存，避免当前内存状态覆盖刚恢复的数据。
- H5 离线缓存采用构建时生成的预缓存清单（含 Worker 资源）；首次在线加载后即可离线打开、继续已保存的对局和生成新题。
- 棋盘和候选数使用普通 `view/text` 与 CSS 实现，没有 DOM/SVG API 依赖；专项图层被转换成绝对定位的线段、窗口框、白点和笼和。
- 计时在应用隐藏或页面不可见时停止推进；暂停状态会随当前题目保存，刷新后恢复。
- 题库和战绩使用本地存储，不需要账号或网络。
- 直接打印依赖 H5；App/小程序可复制分享链接到浏览器打开 H5 版继续操作。
- 主 Web 版使用 `window` / DOM API；uni-app 版只复用不依赖 DOM 的核心逻辑，界面部分为重新实现。
