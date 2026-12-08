# 治愈森林 · Android 安卓端打包与运行指南

本项目由原微信小程序完整迁移而来（方案 A：Vite + React + MediaPipe + Capacitor），默认运行在**独立离线模式**（内置 24 阶高清森林实景、24 张缩略图、8 组 WAV 音效及完整本地演示账号 `P1001` / `T2001`），并已在「个人中心 -> 云端同步模式」预留了 CloudBase HTTP 网关入口，后续随时可与小程序互通。

## 方式一：免安装 Android Studio，云端免费自动出 APK（推荐）
1. 在 GitHub 新建一个仓库，将本文件夹（`治愈森林_Android`）上传/推送上去。
2. 进入仓库的 **Actions** 标签页，运行 **Build Android APK** 工作流（已内置在 `.github/workflows/build-apk.yml`）。
3. 约 2～3 分钟后，在工作流底部的 **Artifacts** 中直接下载 `healing-forest-android-debug-apk` 解压得到 `app-debug.apk`，传到安卓手机即可直接安装。

## 方式二：电脑浏览器先实时体验全部页面
在本目录下运行：
```bash
npm run dev
```
打开终端显示的本地网址，按 `F12` 切换到手机视图即可体验全部 12 个页面、24 阶实景音效与摄像头骨骼识别。

## 方式三：后续在本地 Android Studio 打包 APK
如果后续安装了 Android Studio：
1. 在本目录执行 `npm run android:prepare`（构建前端并同步至 `android/`）。
2. 用 Android Studio 打开 `android/` 目录，点击菜单 **Build -> Build Bundle(s) / APK(s) -> Build APK(s)** 即可生成安装包。

## 后续一键切换云端与微信小程序互通
1. 在微信云开发控制台为 `rehabCloud` 开启 **HTTP 访问服务**，复制访问地址。
2. 打开安卓 App，进入 **我的 -> 账号与安全设置 -> 云端同步模式**，粘贴地址保存即可。
