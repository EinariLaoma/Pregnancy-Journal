# 鸿蒙原生外壳（DevEco Studio）· v1.0.9 需要改的两处

网页部分（`index.html`）推送到 GitHub 后鸿蒙 App 联网打开就会更新；下面两处是 **App 外壳本身** 的设置，必须在 DevEco Studio 里改完重新安装一次，以后网页更新不用再动。

| 问题 | 根因 | 改哪里 |
|---|---|---|
| 小冰显示「未联网」 | App 没声明 `GET_NETWORK_INFO` 权限，鸿蒙 Web 内核里 `navigator.onLine` 恒为 false | ① `module.json5` 加权限（网页 v1.0.9 也已不再依赖这个值，二者任一生效即可） |
| 底部栏离屏幕底边有一截 | Web 组件默认排在安全区内，不延伸到底部手势条区域 | ② `Index.ets` 给 Web 加 `expandSafeArea` |
| 记录面板被键盘挡住 / 打字看不到 | 默认只缩小可视区，底部固定面板留在键盘后面 | ② `Index.ets` 设 `keyboardAvoidMode(RESIZE_CONTENT)` |

## ① entry/src/main/module.json5

在 `"module": { … }` 里找到 `"requestPermissions"`（没有就新建），改成：

```json5
"requestPermissions": [
  { "name": "ohos.permission.INTERNET" },
  { "name": "ohos.permission.GET_NETWORK_INFO" }
],
```

两个都是系统直接授予的普通权限，不弹授权框。

## ② entry/src/main/ets/pages/Index.ets

用本文件夹里的 [`Index.ets`](Index.ets) **整份替换**。要点：

- `.expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])`：网页铺满整块屏幕，底部栏背景一直延伸到屏幕最底，图标由网页按手势条高度自动上移（`env(safe-area-inset-bottom)`）。
- `.keyboardAvoidMode(WebKeyboardAvoidMode.RESIZE_CONTENT)`：键盘弹出时网页高度跟着缩短。
- `onBackPress`：返回手势先关网页里的弹窗/子页面，回到首页后再退出。
- 如果你原来的 `Index.ets` 里还有别的自定义代码（如 `onShowFileSelector`），把它们保留合并进来即可；没有就直接替换。

## 重新安装

DevEco Studio → 连接手机 → 点 ▶ Run。装好后打开 App，右上角「… → 检查更新」应显示 **v1.0.9**。
