# v1.4.0 外壳可选更新：主题跟随手机深浅色 + 状态栏颜色跟随主题

**不更新也能用**：主题和换头像都在网页里，推送后华为 App 直接生效；从相册选头像用的是外壳里原来就有的相册选择器，不用改外壳。

更新外壳只解决两件事：

| 不更新外壳时 | 更新后 |
|---|---|
| 主题选「自动」读不到手机深浅色，一直用白天主题 | 「自动」跟着手机深色模式切换 |
| 手机是浅色模式、App 用夜间主题时，顶部时间/电量图标是黑色，看不清 | 状态栏和底部手势条图标跟着主题变白/变黑 |

做法：用本文件夹里的 [`Index.ets`](Index.ets) 整份替换 `entry/src/main/ets/pages/Index.ets`，然后按下面「重新安装（不要先卸载！）」覆盖安装。改动只有三处（都标了 ★v1.4.0）：`ShellBridge` 小桥类、`.darkMode(WebDarkMode.Auto)` + `.forceDarkAccess(false)`、`.javaScriptProxy({ name: 'pjShell', … })`。

---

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

## 重新安装（不要先卸载！）

1. 先在 App 里「左上角头像 → 数据备份 → 导出备份」留一份（保险）。
2. DevEco Studio 连接手机 → 点 ▶ Run，直接**覆盖安装**。卸载会把手机里的所有记录一起删掉。
3. 装好后打开 App → 「… → 检查更新」应显示 **v1.1.0** 或更新。

> 为什么之前收不到更新：旧外壳缺网络状态权限，网页一直认为「没联网」，「检查更新」直接被拦截；
> 同时 github.io 在国内经常要好几秒才能连上，旧版超过 3.5 秒就放弃下载、继续用旧缓存。
> v1.1.0 改成「先用缓存打开、后台继续下载，下次打开就是新版」。
