// 孕期日记 · 鸿蒙原生外壳（DevEco Studio 工程里的 entry/src/main/ets/pages/Index.ets，整份替换）
// v1.0.9：全面屏铺满（底部栏贴到屏幕最底）、键盘弹出时网页跟着缩短（记录面板贴在键盘上方）、返回手势交给网页处理
import { webview } from '@kit.ArkWeb';

const APP_URL: string = 'https://einarilaoma.github.io/Pregnancy-Journal/';

@Entry
@Component
struct Index {
  controller: webview.WebviewController = new webview.WebviewController();

  // 返回手势：网页里有弹窗/子页面时先交给网页关闭，退到首页后再退出 App
  onBackPress(): boolean {
    try {
      if (this.controller.accessBackward()) {
        this.controller.backward();
        return true;
      }
    } catch (e) {
    }
    return false;
  }

  build() {
    Column() {
      Web({ src: APP_URL, controller: this.controller })
        .width('100%')
        .height('100%')
        .javaScriptAccess(true)
        .domStorageAccess(true)        // localStorage：所有记录存在这里，必须开
        .databaseAccess(true)          // IndexedDB：小冰的图片/文件附件
        .fileAccess(true)
        .backgroundColor('#FFF6FA')
        // ① 全面屏：网页铺到状态栏和底部手势条下面，网页用 env(safe-area-inset-*) 自己留白
        .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
        // ② 键盘：布局视口跟着缩短，底部的记录面板/小冰输入框会自动停在键盘上方
        .keyboardAvoidMode(WebKeyboardAvoidMode.RESIZE_CONTENT)
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#FFF6FA')
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }
}
