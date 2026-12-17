import { webview } from '@kit.ArkWeb';
import { picker } from '@kit.CoreFileKit';
import { photoAccessHelper } from '@kit.MediaLibraryKit';
import { promptAction, window } from '@kit.ArkUI';
import { common, ConfigurationConstant } from '@kit.AbilityKit';

const APP_URL: string = 'https://einarilaoma.github.io/Pregnancy-Journal/';
const BG: string = '#FFF6FA';

/* ★v1.4.0：给网页用的小桥（网页里叫 window.pjShell）
   网页切到夜间/白天主题时调用 setBar(true/false)，状态栏和底部手势条的图标跟着变白/变黑 */
class ShellBridge {
  ctx: common.UIAbilityContext | null = null;

  setBar(dark: boolean): void {
    if (this.ctx === null) {
      return;
    }
    const c: string = dark ? '#FFFFFF' : '#000000';
    window.getLastWindow(this.ctx).then((win: window.Window) => {
      win.setWindowSystemBarProperties({
        statusBarColor: '#00000000',
        statusBarContentColor: c,
        navigationBarColor: '#00000000',
        navigationBarContentColor: c
      });
    }).catch(() => {});
  }
}

@Entry
@Component
struct Index {
  controller: webview.WebviewController = new webview.WebviewController();
  bridge: ShellBridge = new ShellBridge();

  aboutToAppear(): void {
    const ctx = getContext(this) as common.UIAbilityContext;
    this.bridge.ctx = ctx;
    // ★v1.1.0：系统深色模式时状态栏图标用白色，浅色模式用黑色
    let dark: boolean = false;
    try {
      dark = ctx.config.colorMode === ConfigurationConstant.ColorMode.COLOR_MODE_DARK;
    } catch (e) {
    }
    const iconColor: string = dark ? '#FFFFFF' : '#000000';
    window.getLastWindow(ctx).then((win: window.Window) => {
      win.setWindowSystemBarProperties({
        // ★v1.1.0：状态栏、底部手势条背景改为透明，让网页的顶栏/底部栏一直铺到屏幕边缘
        statusBarColor: '#00000000',
        statusBarContentColor: iconColor,
        navigationBarColor: '#00000000',
        navigationBarContentColor: iconColor
      });
    }).catch(() => {});
  }

  async pickFiles(imageOnly: boolean): Promise<string[]> {
    let useAlbum: boolean = imageOnly;
    if (!imageOnly) {
      const r = await promptAction.showActionMenu({
        title: '选择来源',
        buttons: [
          { text: '从相册选图片', color: '#333333' },
          { text: '从文件中选（PDF / Word）', color: '#333333' }
        ]
      });
      useAlbum = r.index === 0;
    }
    if (useAlbum) {
      const opt = new photoAccessHelper.PhotoSelectOptions();
      opt.MIMEType = photoAccessHelper.PhotoViewMIMETypes.IMAGE_TYPE;
      opt.maxSelectNumber = 6;
      const res = await new photoAccessHelper.PhotoViewPicker().select(opt);
      return res.photoUris;
    }
    const dopt = new picker.DocumentSelectOptions();
    dopt.maxSelectNumber = 5;
    return await new picker.DocumentViewPicker(getContext(this)).select(dopt);
  }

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
        .backgroundColor(BG)
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .databaseAccess(true)
        .fileAccess(false)
        // ★v1.4.0：网页能读到手机的深浅色设置（主题选「自动」时跟着手机变），不做强制反色
        .darkMode(WebDarkMode.Auto)
        .forceDarkAccess(false)
        // ★v1.4.0：注册 window.pjShell，让网页切主题时同步状态栏图标颜色
        .javaScriptProxy({
          object: this.bridge,
          name: 'pjShell',
          methodList: ['setBar'],
          controller: this.controller
        })
        // ★v1.1.0：网页铺满到状态栏和底部手势条下面（网页用 env(safe-area-inset-*) 自己留白）
        .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
        // ★v1.1.0：键盘弹出时网页高度跟着缩短，记录面板/小冰输入框停在键盘上方
        .keyboardAvoidMode(WebKeyboardAvoidMode.RESIZE_CONTENT)
        .onShowFileSelector((event) => {
          if (!event) {
            return false;
          }
          const accept: string = event.fileSelector.getAcceptType().join(',');
          const imageOnly: boolean = accept.length > 0 &&
            accept.split(',').every((t: string) => t.trim().startsWith('image'));
          this.pickFiles(imageOnly)
            .then((uris: string[]) => event.result.handleFileList(uris))
            .catch(() => event.result.handleFileList([]));
          return true;
        })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(BG)
    // ★v1.1.0：外层容器同样铺满
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }
}
