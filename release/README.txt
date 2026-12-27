数独工坊 · uni-app Android 安装包

文件: sudoku-atelier-0.2.2.apk
包名: com.sudokuatelier.app
版本: 0.2.2 (versionCode 220)
应用名: 数独工坊
DCloud appid: __UNI__611F285
签名: DCloud 云端证书（测试包，不用于应用商店发布）
编译: HBuilderX + uni-app 编译器 5.41 (Vue 3)
支持 ABI: arm64-v8a, armeabi-v7a, x86
最低 Android: 5.0 (API 21)

本版修复 H5 宽屏下的弹窗布局：设置/生成器/提示/说明等底部抽屉改为居中对话框；逐步推理改为居中弹窗，棋盘限制最大宽度。手机端仍保留底部抽屉和全屏推理。
手机游戏页保持 v0.2.1 的紧凑布局：单行数字键盘、计时在标题右侧、单行功能入口。

安装：把 apk 传到 Android 手机后点击安装；首次安装需要允许“安装未知来源应用”。
当前电脑未连接 Android 设备，因此未执行 adb 安装。

说明：manifest 中已关闭 uni 统计；APK 中仍会看到 DCloud 运行时带入的基础权限（网络、存储、设备状态等），本应用代码不读取这些权限。
直接打印与题集打印目前只在 H5 版可用；App 可复制分享链接到浏览器中使用 H5 版打印。
