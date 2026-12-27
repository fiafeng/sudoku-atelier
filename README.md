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

v0.4.0 新增能力：

| 六种专项变体与纯逻辑 | 温度计数独 |
| --- | --- |
| ![六种专项变体与纯逻辑](screenshots/generator-variants.png) | ![温度计数独](screenshots/thermo.png) |

| 月历与成就 | 分享卡片与二维码 |
| --- | --- |
| ![月历与成就](screenshots/stats-calendar.png) | ![分享卡片与二维码](screenshots/share-card.png) |

| 本地生成 PDF 题集 |
| --- |
| ![本地生成 PDF 题集](screenshots/pdf-set.png) |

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
- 六种专项变体：窗口、锯齿、连续、杀手、温度计、超数独。
  - 温度计路径从圆头开始严格递增；超数独在标准宫之外追加四个交叠的 3×3 窗口。
  - 极限杀手不使用单格笼，避免单格笼的和直接等同于已知数。
- 纯逻辑生成：生成器可选择“不用试探”。系统会从唯一解补入必要已知数，直到候选传播、进阶逻辑步骤即可完成；实际已知数可能高于目标，界面会显示“纯逻辑”并使用实际已知数计时。
- 规则与候选解释：查看当前玩法的规则速查；选中空格后，逐个候选数展开直接排除原因。
  - 支持同行、同列、同宫、窗口、锯齿区域、对角线、马步、国王、不连续、连续白点。
  - 杀手笼解释和值、固定数字与剩余格的可行性；温度计解释路径长度限制以及已填数字的先后关系。
  - 冲突盘面会优雅提示无法计算候选。
- 逐步推理：原始题面 / 当前确认盘面两种起点，步骤目录、上一步/下一步/下一关键步、自动播放，以及反证试探分支验证。当前确认盘面中手动填写的数字会在棋盘上用青色数字和角标标出。
- 全量数据备份与恢复：
  - 导出当前对局、题库、战绩、每日进度和偏好；H5 可下载 JSON / 复制，微信小程序可通过微信文件选择/发送，App 可读取/保存下载目录中的备份。
  - 恢复前先校验备份并确认；每次恢复前自动保存当前数据为安全快照，误恢复后可以再交换回来。
  - 支持恢复全部数据、仅题库或仅战绩与每日进度。
- 计时与暂停：实时显示用时，暂停后停止计时并锁定棋盘；计时状态随存档保存。
- 题库：自动保存有进度的对局；支持搜索、按状态/难度/玩法/逻辑等级/标签筛选、收藏、重命名、标签、删除、批量删除和重新打开。
- 每日一题与月历：按日期生成同一道题，记录每日连击与最长连击；战绩面板显示当月完成月历与所选日期详情。
- 成就：15 项完成、连续、挑战、速度、玩法与规则成就。
- 战绩统计：完成局数、累计用时、提示数、错误数、挑战完成；按难度、规则和组合汇总最佳用时。
- 导入：81 位题面、分享链接、导出 JSON；按所选规则校验唯一解。
- 导出与分享：题目串、可读题面、JSON 下载、分享链接复制、系统分享。
- 分享链接 v2：压缩专项规则元数据、不携带答案，打开时按题面和规则求解；兼容 v1 旧链接。H5 默认使用当前站点地址，可通过 `VITE_SHARE_BASE_URL` 覆盖。
- 分享卡片：将当前题面、规则、二维码渲染成可保存的题面图片，图片不包含答案。
- PDF 题集：H5 在本地生成 A4 PDF，支持 1–10 题与可选答案页；也可直接调用打印对话框。
- H5 桌面体验：窗口宽度 ≥ 1024px 时棋盘与输入区双栏排布；方向键选格、1–9 填数、N 笔记、Backspace/Delete 擦除、Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z（或 Y）重做；棋盘下方显示候选解释面板，快捷键面板可一键打开。
- H5 PWA：构建时生成 manifest 与 Service Worker，首次在线加载后可安装到桌面并离线打开；更新时可显示“发现新版本”并刷新；设置里提供安装入口。
- H5 无障碍与舒适设置：棋盘、行、列与格子的 ARIA 角色和标签；支持大字号、减少动效，系统 `prefers-reduced-motion` 也可触发减少动效。
- 微信小程序：生成任务使用独立 Worker，题库内的分享卡片可直接转发给微信好友，文件备份通过微信文件能力处理。
- 多选批量操作：可一次为多个格子填数、切换笔记或擦除，也可以整行/整列/整宫选择。
- 色弱友好配色：蓝橙配色与错误、冲突格纹理。
- 自定义已知数数量：生成器可在可行范围内调整已知数数量。
- 自动候选数、错误检查、自动检查错误、挑战模式。
- 撤销/重做、提示、检查、揭晓答案、完成弹窗。
- 输入：选格、数字键盘、笔记模式、擦除、自动清理笔记。
- 深色主题、本地保存与离线生成。

## 平台能力与限制

- **H5**：完整实现计时、题库、每日一题、战绩、规则解释、备份恢复、文件导入导出、分享链接、二维码/题面图片、PDF 题集、打印、Web Worker 生成、PWA、大字号、减少动效和键盘快捷键。窗口宽度达到 768px 时弹窗居中；达到 1024px 时棋盘与输入区双栏。
- **微信小程序**：支持生成 Worker、导入、导出 JSON/题面、复制/系统分享链接、备份文件选择与发送、题库、每日一题、战绩、规则解释、计时、多选、色弱与自定义已知数。直接打印、PDF 和 H5 的键盘/大字号设置不在小程序提供。进入小程序的原生分享卡片由页面 `onShareAppMessage` 提供；如果分享参数超过微信路径长度安全阈值，会退化为只分享小程序入口，此时请使用二维码或复制链接。二维码与题面预览依赖平台对 data URL / SVG 图片的支持，文件分享使用微信文件能力。
- **App**：支持导入、导出 JSON/题面、复制分享链接、系统分享、备份文件保存到下载目录/读取下载目录中的备份、题库、每日一题、战绩、规则解释、计时、多选、色弱与自定义已知数。受 uni-app App 运行时限制，生成任务仍在 JSCore 主线程同步执行，未使用独立 Worker；App 的文件选择不是系统文件选择器，而是下载目录中的备份文件。直接打印、PDF、PWA 与 H5 键盘/大字号设置在 App 端不提供。
- **分享链接**：H5 默认指回当前站点，App/小程序默认使用 GitHub Pages；链接只携带题面、规则和元数据，打开后按这些信息求解并校验唯一解。可在构建时设置 `VITE_SHARE_BASE_URL`。
- **专项变体**：温度计、超数独已接入；箭头（Arrow）、连号（Renban）尚未加入，因为当前内置引擎没有对应规则支持，需要扩展求解器后才能保证唯一解与候选传播。
- **真机测试**：H5 自动化测试覆盖 Chromium、Firefox、WebKit；微信小程序和 App 的编译产物已验证，但当前环境没有连接 Android 真机，也没有完成 App/微信开发者工具的真机自动化测试。发布前仍应在微信开发者工具或真机上人工检查一次。
- 项目不需要后端，所有数据保存在本机；设置里的“数据备份与恢复”可以导出和恢复全部本地数据。

## 目录结构

```text
.
├─ .github/workflows/ci.yml           GitHub Actions：单元、三浏览器 H5、三端构建
├─ src/
│  ├─ pages/index/index.vue           主页面编排
│  ├─ components/
│  │  ├─ SudokuBoard.vue              棋盘、候选数、图层、ARIA
│  │  ├─ BottomSheet.vue              通用底部面板
│  │  ├─ WalkthroughPanel.vue         逐步推理面板
│  │  ├─ StatsSheet.vue               战绩统计面板
│  │  ├─ LibrarySheet.vue             题库、搜索、筛选、标签与批量操作
│  │  ├─ DailyCalendar.vue            每日一题月历
│  │  ├─ AchievementsGrid.vue         成就网格
│  │  ├─ ImportSheet.vue              导入面板
│  │  ├─ ExportSheet.vue              导出、分享卡片、PDF、打印与系统分享
│  │  ├─ RuleGuideSheet.vue           规则速查与候选解释面板
│  │  ├─ BackupSheet.vue              备份、恢复与安全快照面板
│  │  ├─ DesktopCandidatePanel.vue    H5 宽屏候选解释面板
│  │  └─ ShortcutSheet.vue            键盘快捷键面板
│  ├─ core/
│  │  ├─ sudoku-core.js               主 Web 版核心的 ESM 版本
│  │  ├─ sudoku-variant-logic.js      专项变体逻辑
│  │  ├─ sudoku-variant-seeds.js      专项极限种子池
│  │  ├─ sudoku-variants.js           已有专项变体适配层
│  │  ├─ variant-extra.js             温度计/超数独适配层
│  │  ├─ vendor-sudoku-engine.js      内置 MIT 引擎封装
│  │  ├─ game-api.js                  统一游戏 API
│  │  ├─ overlay.js                   窗口/锯齿/连续/杀手/温度计/超数独图层数据
│  │  ├─ logic-generator.js           无猜测生成与逻辑补线索
│  │  ├─ share-card.js                题面图片 SVG 与二维码
│  │  ├─ pdf-pages.js                 A4 题集页面 SVG
│  │  ├─ calendar.js                  月历数据
│  │  ├─ achievements.js              成就定义与解锁
│  │  ├─ library.js                   标签、搜索与筛选
│  │  ├─ stats.js                     计时格式、每日配置和统计数据
│  │  ├─ transfer.js                  导入解析、分享链接和打印 HTML
│  │  ├─ backup.js                    备份构建、校验、压缩归档与摘要
│  │  ├─ saved-game.js                存档校验与存档载荷
│  │  ├─ rule-explain.js              规则速查、候选解释与手动填写识别
│  │  ├─ generate-client.js           H5/微信小程序 Worker 客户端与降级
│  │  └─ ...
│  ├─ platform/
│  │  ├─ file-transfer.js             H5 / 微信 / App 备份文件传输
│  │  ├─ share-image.js               SVG → data URL / H5 PNG
│  │  └─ pdf-export.js                H5 本地 PDF 组装
│  ├─ composables/
│  │  ├─ useH5Keyboard.js             H5 桌面键盘快捷键
│  │  ├─ useH5Pwa.js                  PWA 安装与更新提示
│  │  ├─ useH5TextScale.js            H5 大字号
│  │  ├─ useBoardInput.js             选格输入、笔记与擦除
│  │  ├─ useBoardHistory.js           撤销/重做历史
│  │  ├─ useGameLoading.js            生成加载状态
│  │  └─ useGameTimer.js              计时、暂停与页面可见性
│  ├─ workers/
│  │  ├─ generate-worker.js           H5 Web Worker
│  │  └─ generate-worker-mp.js        微信小程序 Worker 入口
│  ├─ config.js                       版本与分享基础地址
│  ├─ styles/theme.css                主题、颜色和动效偏好变量
│  ├─ App.vue
│  ├─ main.js
│  ├─ manifest.json
│  └─ pages.json
├─ release/                           当前 Android 安装包与校验值
├─ scripts/
│  ├─ sync-core.mjs                   从本地 Web 主版同步生成核心模块（可选）
│  ├─ build-pwa.mjs                   H5 构建后生成 manifest 与 Service Worker
│  ├─ build-worker-mp.mjs             微信小程序 Worker 打包与 app.json 配置
│  └─ version.mjs                     版本单一来源同步与一致性检查
├─ tests/
│  ├─ unit/logic.test.mjs             纯逻辑与 Worker 协议单元测试
│  ├─ h5-smoke.py                     主流程冒烟测试
│  └─ h5-features.py                  功能、桌面、备份、分享/PDF、PWA 测试
└─ screenshots/                       README 截图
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

# 版本检查
npm run version:check
```

构建产物：

- H5：`dist/build/h5`。
- 微信小程序：`dist/build/mp-weixin`。`npm run build:mp-weixin` 同时会用 esbuild 生成 `workers/generate-worker.js` 并写入 `app.json` 的 `workers` 配置。
- App：`dist/build/app`，用 HBuilderX 导入。

部署与开发提示：

- H5 产物可以直接部署为静态站点。`npm run build:h5` 在 uni-app 构建后会运行 `scripts/build-pwa.mjs`，写入 `manifest.webmanifest` 和带资源版本号的 `sw.js`；如果直接运行底层的 `uni build`，不会生成 PWA 文件。Service Worker 只在生产构建注册。
- 微信小程序：将 `dist/build/mp-weixin` 导入微信开发者工具，确认 Worker 目录与 `app.json` 的 `workers` 字段仍然存在。
- App：将 `dist/build/app` 导入 HBuilderX；打包命令需要 HBuilderX 已打开项目并登录。
- Windows PowerShell 如果执行策略阻止 `npm`，使用 `npm.cmd`。

分享链接的基础地址：

- H5 未配置时默认使用当前页面的源站和路径。
- App / 小程序无法推断公开地址，默认使用 `https://fiafeng.github.io/sudoku-atelier/`。
- 构建前可复制 `.env.example` 为 `.env` 并设置 `VITE_SHARE_BASE_URL` 覆盖所有平台。

## 版本与发布检查

`package.json` 的 `version` 是当前版本来源。修改版本后运行：

```bash
npm run version:sync
npm run version:check
```

`version:sync` 会同步 `src/manifest.json` 中的 `versionName`/`versionCode`、`src/config.js` 的 `APP_VERSION` 和 `package-lock.json`，并由 versionCode 自动生成规则（例如 `0.4.0` → `400`）校验。`build:h5`、`build:mp-weixin`、`build:app` 前也会自动运行一致性检查。

GitHub Actions 工作流位于 `.github/workflows/ci.yml`，包含：

- Node 单元测试与三端构建；
- Chromium、Firefox、WebKit 三种浏览器的 H5 冒烟与功能测试。

## Android 安装包

当前版本：`v0.4.0`。

- 文件：[`release/sudoku-atelier-0.4.0.apk`](release/sudoku-atelier-0.4.0.apk)
- GitHub Release：[v0.4.0](https://github.com/fiafeng/sudoku-atelier/releases/tag/v0.4.0)
- 包名：`com.sudokuatelier.app`
- 版本：`0.4.0`（versionCode 400）
- DCloud appid：`__UNI__611F285`
- 签名：DCloud 云端证书
- 支持 CPU：`arm64-v8a`、`armeabi-v7a`、`x86`
- 最低 Android：5.0（API 21）
- 应用图标：数独工坊九宫格图标
- 校验值见 [`release/SHA256SUMS.txt`](release/SHA256SUMS.txt)

这份 APK 通过 HBuilderX 登录账号云端打包生成，应用已关闭 uni 统计。它是测试包，不适合直接提交应用商店；正式发布前需要补充隐私合规配置并使用自己的签名证书。APK 中仍会看到 DCloud 运行时带入的基础权限（网络、存储、设备状态等），当前应用代码不读取这些权限。旧版本 `v0.1.0`、`v0.2.0`、`v0.2.1`、`v0.2.2`、`v0.3.0` 仍保留在 GitHub/Gitee 的 Releases 页面。

使用 HBuilderX CLI 重新打包 Android：

```powershell
# 先登录 HBuilderX，并确保 launcher、app-safe-pack 插件已安装
# 将 <HBuilderX 安装目录> 和 <项目绝对路径> 替换为你的实际路径
& '<HBuilderX 安装目录>\cli.exe' pack --project '<项目绝对路径>' --platform android --android.packagename com.sudokuatelier.app --android.androidpacktype 3
```

- `androidpacktype 3` 表示 DCloud 云端证书；当前新应用已不支持公共测试证书。
- 第一次使用云打包时，HBuilderX 可能提示安装 `launcher` 和 `app-safe-pack` 插件。
- 云端打包完成后，HBuilderX 会返回一个临时 APK 下载链接，需及时下载。

## 验证

纯逻辑单元测试：

```bash
npm run test:unit
```

单元测试覆盖：

- 规则解释与“不连续”排除 6/8 的回归用例、冲突盘面降级；
- 分享链接 v2/v1；
- 备份构建、校验、压缩归档；
- 日历、成就、题库搜索/筛选；
- 温度计/超数独生成、覆盖层、候选解释与分享；
- 无需试探生成的补线索逻辑；
- 微信小程序 Worker 入口与消息协议；
- 题面分享卡和 PDF 页面 SVG。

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

H5 功能测试覆盖手机首屏布局、规则解释、宽屏双栏与居中弹窗、键盘快捷键、计时与暂停、多选批量、色弱主题、自定义已知数、题库搜索/筛选/标签/批量模式、月历与成就、六种变体与纯逻辑生成、分享卡片下载、本地 PDF、备份文件导入/选择性恢复/安全快照回滚、PWA 离线、安装提示与更新横幅、大字号和减少动效。Chromium 下还会测试下载、文件选择、PDF 和 PWA 相关子项；Firefox/WebKit 会跳过依赖浏览器安装/剪贴板/文件下载能力的重子项。

构建验证：

```bash
npm run build:h5
npm run build:mp-weixin
npm run build:app
```

微信小程序的 Worker 产物会由 `build:mp-weixin` 生成；单元测试会验证 Worker 消息协议，但微信真机仍应在开发者工具中人工验证。App/小程序当前没有可连接的真机自动化测试环境。

## 核心同步

`src/core/` 中的核心生成/变体文件是从 Web 主版对应模块转换来的 ESM 版本，仓库中的这些文件已经生成好，构建 uni-app 时不需要 Web 主版。

`scripts/sync-core.mjs` 是维护工具：它读取上一级目录中的 Web 主版源文件。只有本地同时保有 Web 主版时才能执行：

```bash
npm run sync:core
```

脚本会转换以下模块：

- `sudoku-core.js`
- `sudoku-variant-logic.js`
- `sudoku-variant-seeds.js`
- `sudoku-variants.js`
- `vendor/sudoku-engine.js`

第三方专项变体引擎的 MIT 许可文件保留在 `src/core/vendor-sudoku-engine.LICENSE.txt`。新增的温度计/超数独适配层 `variant-extra.js`、无猜测生成和展示模块属于 uni-app 仓库的手写适配，不在自动同步覆盖列表中。

## 实现说明

- 主页面把规则解释、候选解释、存档校验、备份、H5 键盘、分享配置、生成客户端、计时、历史、输入与加载状态拆到 `src/core/`、`src/composables/`、`src/platform/` 和 `src/workers/`；纯逻辑模块可直接用 Node 测试。
- H5 生成题目优先使用 Web Worker；微信小程序使用 wx.createWorker 与单独的 Worker 产物；Worker 不可用时都会退回同步生成。App 端受平台限制，仍为同步生成。
- 温度计/超数独通过内置引擎的 `thermo` / `hyper` 变体接入，并对候选人、冲突、覆盖层和分享链接做统一适配。
- 无猜测模式先正常生成唯一解题目，再从唯一解按需补入已知数，直到 `buildWalkthrough` 在不允许试探的情况下完成；界面记录实际线索数并展示“纯逻辑”标记。题库中的逻辑筛选来自保存的逻辑等级。
- 分享卡片是独立的 SVG 页面，包含题面、规则摘要与二维码；H5 会把 SVG 转成 PNG 供下载，二维码由 `qrcode-generator` 在本地生成。
- PDF 题集由 `pdf-pages.js` 生成 A4 SVG 页面，再由 H5 转成图片并由 `jspdf` 组装为 PDF；生成过程不依赖服务端。PDF 是本地生成的图像式 PDF，主要用于打印/分享。
- 备份恢复是覆盖式恢复：写入前验证完整备份，恢复前自动保存安全快照；重新载入前暂停自动保存，避免当前内存状态覆盖刚恢复的数据。安全快照交换后可再次恢复。
- H5 离线缓存采用构建时生成的预缓存清单（含 Worker、二维码和 PDF 依赖）；首次在线加载后即可离线打开、继续已保存的对局和生成新题。
- 棋盘和候选数使用普通 `view/text` 与 CSS 实现，专项图层被转换成绝对定位的线段、窗口框、白点和笼和；ARIA 角色、可聚焦格和键盘事件可直接在 H5 使用。
- 主 Web 版使用 `window` / DOM API；uni-app 版只复用不依赖 DOM 的核心逻辑，界面部分为重新实现。
