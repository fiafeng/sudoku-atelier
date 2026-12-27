# 数独工坊 · uni-app 版本

这是数独工坊的 uni-app 移动端实现，使用 Vue 3 + Vite + uni-app，目标端为 **H5、微信小程序、App**。本仓库只包含 uni-app 版本；Web 主版不在本仓库中。

uni-app 版复用了 Web 主版的核心生成、变体规则、逻辑推理与种子数据。

| 首页 | 定制题目 |
| --- | --- |
| ![首页](screenshots/home.png) | ![定制题目](screenshots/generator.png) |

| 深色模式 + 规则范围 | 逐步推理 |
| --- | --- |
| ![深色模式规则范围](screenshots/dark-rule-scope.png) | ![逐步推理](screenshots/walkthrough.png) |

窗口数独示例：

![窗口数独](screenshots/window.png)

## 当前功能

- 六档难度：入门、简单、中等、困难、专家、极限。
- 标准数独与四种可叠加规则：对角线、马步、国王、不连续。
- 四种专项变体：窗口、锯齿、连续、杀手。
- 极限杀手不使用单格笼，避免单格笼的和直接等同于已知数。
- 棋盘标记：选中格、关联格、同数字格、冲突格、标签错误提示、对角线、规则范围。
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
- 本地保存当前题目、进度、笔记和偏好。

## 尚未迁移

首版聚焦移动端作答与推理体验，以下 Web 主版功能暂未搬到 uni-app：

- 计时与暂停。
- 题库、每日一题、战绩统计。
- 导入、导出、分享链接、打印、题集打印。
- 多选批量操作。
- 色弱主题。
- 自定义已知数数量。

这些可以后续逐步补齐；核心逻辑已经抽成独立层，新增功能主要改 `src/pages/index/index.vue` 和组件即可。

## 目录结构

```text
.
├─ src/
│  ├─ pages/index/index.vue          主页面（生成、作答、设置、帮助）
│  ├─ components/
│  │  ├─ SudokuBoard.vue             棋盘、候选数、范围高亮、专项图层
│  │  ├─ BottomSheet.vue             通用底部面板
│  │  └─ WalkthroughPanel.vue        逐步推理面板
│  ├─ core/
│  │  ├─ sudoku-core.js              主 Web 版核心的 ESM 版本
│  │  ├─ sudoku-variant-logic.js     专项变体逻辑
│  │  ├─ sudoku-variant-seeds.js     专项极限种子池
│  │  ├─ sudoku-variants.js          专项变体适配层
│  │  ├─ vendor-sudoku-engine.js     内置 MIT 引擎封装
│  │  ├─ game-api.js                 统一游戏 API
│  │  └─ overlay.js                  窗口/锯齿/连续/杀手图层数据
│  ├─ styles/theme.css               浅色/深色主题变量
│  ├─ App.vue
│  ├─ main.js
│  ├─ manifest.json
│  └─ pages.json
├─ release/                          Android 安装包与校验值
├─ scripts/sync-core.mjs             从本地 Web 主版同步并转换核心模块（可选）
├─ tests/h5-smoke.py                 H5 构建冒烟测试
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

当前已经生成了一份可直接安装的测试包：

- 文件：[`release/sudoku-atelier-0.1.0.apk`](release/sudoku-atelier-0.1.0.apk)
- GitHub Release：[v0.1.0](https://github.com/fiafeng/sudoku-atelier/releases/tag/v0.1.0)
- 包名：`com.sudokuatelier.app`
- 版本：`0.1.0`（versionCode 100）
- DCloud appid：`__UNI__611F285`
- 签名：DCloud 云端证书
- 支持 CPU：`arm64-v8a`、`armeabi-v7a`、`x86`
- 最低 Android：5.0（API 21）
- 应用图标：数独工坊九宫格图标
- 校验值见 [`release/SHA256SUMS.txt`](release/SHA256SUMS.txt)

这份 APK 通过 HBuilderX 登录账号云端打包生成，应用已关闭 uni 统计。它是测试包，不适合直接提交应用商店；正式发布前需要补充隐私合规配置并使用自己的签名证书。APK 中仍会看到 DCloud 运行时带入的基础权限（网络、存储、设备状态等），当前应用代码不读取这些权限。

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

H5 端到端冒烟测试（需要 Playwright 和已构建的 H5 产物）：

```bash
npm run build:h5
python tests/h5-smoke.py

# 其他浏览器
UI_BROWSER=firefox python tests/h5-smoke.py
UI_BROWSER=webkit python tests/h5-smoke.py
# Windows PowerShell:
# $env:UI_BROWSER="firefox"; python tests/h5-smoke.py
```

测试覆盖初始题目生成、填写、撤销/重做、笔记、擦除、提示、规则题生成、规则范围、深色主题、当前确认盘面推理、系统标准解法、反证试探分支、步骤目录和刷新后的本地恢复。

构建验证：

```bash
npm run build:h5
npm run build:mp-weixin
npm run build:app
```

H5 冒烟测试已在 Chrome、Firefox、WebKit 三套浏览器中通过；微信小程序和 App 已验证能编译出产物，真机运行请在微信开发者工具和 HBuilderX 中检查。当前尚未做微信/App 的自动化真机测试。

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
- 当前项目没有定时器与暂停计时，保存的内容只有题目、填写、笔记、揭晓/完成状态、提示次数和逻辑评级。
- 主 Web 版使用 `window` / DOM API；uni-app 版只复用不依赖 DOM 的核心逻辑，界面部分为重新实现。
