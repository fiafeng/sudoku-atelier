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

H5 宽屏下的居中弹窗（手机端仍为底部抽屉 / 全屏推理）：

| 设置弹窗 | 逐步推理弹窗 |
| --- | --- |
| ![H5 居中设置弹窗](screenshots/desktop-sheet.png) | ![H5 居中推理弹窗](screenshots/desktop-walkthrough.png) |

## 当前功能

- 六档难度：入门、简单、中等、困难、专家、极限。
- 标准数独与四种可叠加规则：对角线、马步、国王、不连续。
- 四种专项变体：窗口、锯齿、连续、杀手。
- 极限杀手不使用单格笼，避免单格笼的和直接等同于已知数。
- 手机紧凑布局：计时与暂停并入标题区，功能入口压成单行；数字键盘改为单行，游戏区、输入区和操作按钮可在常见手机首屏内完整显示。
- 计时与暂停：实时显示用时，暂停后停止计时并锁定棋盘。
- 题库：自动保存有进度的对局；支持收藏、重命名、删除和重新打开。
- 每日一题：按日期生成同一道题，记录每日连击与最长连击。
- 战绩统计：完成局数、累计用时、提示数、错误数、挑战完成；按难度、规则和组合汇总最佳用时。
- 导入：81 位题面、分享链接、导出 JSON；按所选规则校验唯一解。
- 导出与分享：题目串、可读题面、JSON 下载、分享链接复制。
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

- **H5**：完整实现计时、题库、每日一题、战绩、导入导出、分享链接、打印与题集打印。直接打印调用浏览器打印对话框，并生成 A4 版式。
- **H5 宽屏**：窗口宽度达到 768px 时，生成器、设置、提示、说明等底部抽屉改为居中对话框，逐步推理改为居中弹窗并限制棋盘最大宽度；手机端仍保留底部抽屉和全屏推理。
- **微信小程序 / App**：导入、导出 JSON/题面、复制分享链接、计时、题库、每日一题、战绩、多选、色弱与自定义已知数都可在运行时使用。当前直接打印与题集打印只在 H5 版提供；App/小程序会给出提示，可以复制分享链接到浏览器中打开 H5 版后打印。
- 小程序原生分享菜单没有额外配置；应用内提供的是复制分享链接。
- 分享链接指向 GitHub Pages 上的 H5 版，打开后会用同一题面、规则和答案载入当前对局。
- 项目不需要后端，所有数据保存在本机。

## 目录结构

```text
.
├─ src/
│  ├─ pages/index/index.vue          主页面（生成、作答、计时、题库、统计、设置）
│  ├─ components/
│  │  ├─ SudokuBoard.vue             棋盘、候选数、范围高亮、专项图层
│  │  ├─ BottomSheet.vue             通用底部面板
│  │  ├─ WalkthroughPanel.vue        逐步推理面板
│  │  ├─ StatsSheet.vue              战绩统计面板
│  │  ├─ LibrarySheet.vue            题库面板
│  │  ├─ ImportSheet.vue             导入面板
│  │  └─ ExportSheet.vue             导出、分享、打印面板
│  ├─ core/
│  │  ├─ sudoku-core.js              主 Web 版核心的 ESM 版本
│  │  ├─ sudoku-variant-logic.js     专项变体逻辑
│  │  ├─ sudoku-variant-seeds.js     专项极限种子池
│  │  ├─ sudoku-variants.js          专项变体适配层
│  │  ├─ vendor-sudoku-engine.js     内置 MIT 引擎封装
│  │  ├─ game-api.js                 统一游戏 API
│  │  ├─ overlay.js                  窗口/锯齿/连续/杀手图层数据
│  │  ├─ stats.js                    计时格式、每日配置和统计数据
│  │  └─ transfer.js                 导入解析、分享链接和打印 HTML
│  ├─ styles/theme.css               浅色/深色/色弱主题变量
│  ├─ App.vue
│  ├─ main.js
│  ├─ manifest.json
│  └─ pages.json
├─ release/                          Android 安装包与校验值
├─ scripts/sync-core.mjs             从本地 Web 主版同步并转换核心模块（可选）
├─ tests/
│  ├─ h5-smoke.py                    主流程冒烟测试
│  └─ h5-features.py                 计时/多选/题库/每日/统计/导入导出/打印测试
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

## Android 安装包

当前版本：`v0.2.2`。

- 文件：[`release/sudoku-atelier-0.2.2.apk`](release/sudoku-atelier-0.2.2.apk)
- GitHub Release：[v0.2.2](https://github.com/fiafeng/sudoku-atelier/releases/tag/v0.2.2)
- 包名：`com.sudokuatelier.app`
- 版本：`0.2.2`（versionCode 220）
- DCloud appid：`__UNI__611F285`
- 签名：DCloud 云端证书
- 支持 CPU：`arm64-v8a`、`armeabi-v7a`、`x86`
- 最低 Android：5.0（API 21）
- 应用图标：数独工坊九宫格图标
- 校验值见 [`release/SHA256SUMS.txt`](release/SHA256SUMS.txt)

这份 APK 通过 HBuilderX 登录账号云端打包生成，应用已关闭 uni 统计。它是测试包，不适合直接提交应用商店；正式发布前需要补充隐私合规配置并使用自己的签名证书。APK 中仍会看到 DCloud 运行时带入的基础权限（网络、存储、设备状态等），当前应用代码不读取这些权限。旧版本 `v0.1.0`、`v0.2.0`、`v0.2.1` 仍保留在 GitHub/Gitee 的 Releases 页面。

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

主流程测试覆盖初始题目生成、填写、撤销/重做、笔记、擦除、提示、规则题生成、规则范围、深色主题、当前确认盘面推理、系统标准解法、反证试探分支、步骤目录和刷新后的本地恢复。

功能测试覆盖手机首屏布局、H5 宽屏居中弹窗与推理面板尺寸、计时与暂停、多选批量、色弱主题、自定义已知数、题库收藏/重命名、每日一题入口、近完成题面导入、导出分享链接、打印与战绩记录。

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

- 当前 uni-app 版没有使用 Web Worker，生成在 H5/小程序/App 的 JavaScript 主线程中同步执行；生成期间显示遮罩，极端组合会依赖内置种子池加速。
- 棋盘和候选数使用普通 `view/text` 与 CSS 实现，没有 DOM/SVG API 依赖；专项图层被转换成绝对定位的线段、窗口框、白点和笼和。
- 计时在应用隐藏或页面不可见时停止推进；暂停状态会随当前题目保存，刷新后恢复。
- 题库和战绩使用本地存储，不需要账号或网络。
- 分享链接和直接打印依赖 H5；App/小程序复制链接后可以在浏览器打开 H5 版继续操作。
- 主 Web 版使用 `window` / DOM API；uni-app 版只复用不依赖 DOM 的核心逻辑，界面部分为重新实现。
