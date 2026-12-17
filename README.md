# 孕期日记 · 网页 App（PWA）

可以添加到 iPhone 主屏幕、像 App 一样全屏打开；离线可用；联网时可以接大模型 AI；改完文件上传到 GitHub，她那边下次联网打开就是新版。

## 文件结构

| 文件 | 作用 |
|---|---|
| `index.html` | App 本体（全部内容、样式、脚本都在这一个文件里） |
| `manifest.webmanifest` | App 名称、图标、全屏显示方式 |
| `sw.js` | Service Worker：离线缓存 + 自动更新 |
| `icons/` | 主屏幕图标（iOS 用 `apple-touch-icon.png`） |
| `.nojekyll` | 让 GitHub Pages 原样发布文件 |
| `worker/ai-proxy.js` | （可选）AI 中转，Cloudflare Worker 用 |
| `harmony/` | 鸿蒙原生 App 外壳（DevEco Studio）的 `Index.ets` 和权限说明，见 `harmony/README.md` |

## 一、第一次部署（只用网页版 GitHub，约 5 分钟）

1. 登录 GitHub → 右上角 **+** → **New repository**，名字填 `Pregnancy-Journal`，选 **Public**，点 **Create repository**。
2. 在新仓库页面点 **uploading an existing file**，把本文件夹里的**所有文件和文件夹**拖进去（包括 `icons`、`worker` 文件夹和 `.nojekyll`；电脑上看不到 `.nojekyll` 也没关系，可以不传）→ **Commit changes**。
3. 仓库 **Settings → Pages** → Source 选 **Deploy from a branch** → Branch 选 `main`、目录 `/ (root)` → **Save**。
4. 等 1–2 分钟，地址是：`https://你的用户名.github.io/Pregnancy-Journal/`

## 二、在她的 iPhone 上安装

1. 用 **Safari** 打开上面的地址（微信里打开不行，要先「在 Safari 中打开」）。
2. 点底部 **分享** 按钮 → **添加到主屏幕**（iOS 26 里确认「作为网页 App 打开」是开着的）→ 添加。
3. 以后从桌面图标打开。

> ⚠️ iOS 里「Safari 打开的网页」和「主屏幕 App」的数据是**分开存**的。之前在 Safari 里记的数据，要先在 Safari 里点「左上角头像 → 数据备份 → 导出备份」，再到主屏幕 App 里「导入备份」。

## 三、设置 AI（二选一）

### 方案 A：DeepSeek 直连（推荐先用这个）
1. 在 [platform.deepseek.com](https://platform.deepseek.com) 注册 → 充少量余额 → **API Keys** 创建一个 Key。
2. App 里：点**左上角头像** → **小冰设置** → 接入方式选「DeepSeek 官方」→ 粘贴 Key → **测试连接**。
3. Key 只存在她这台手机里，不会进 GitHub。
4. 想让小冰看检查单照片 / PDF，模型要用 `deepseek-flash`（支持看图）；`deepseek-v4-pro` 只能看文字。

### 方案 B：自建中转（要藏 Key，或想用通义千问 / 智谱 / Kimi）
1. 注册 Cloudflare → **Workers 和 Pages → 创建 Worker** → 把 `worker/ai-proxy.js` 的内容粘进去 → 部署。
2. Worker **设置 → 变量和机密**：
   - `UPSTREAM_URL`：例 `https://api.deepseek.com` 或 `https://dashscope.aliyuncs.com/compatible-mode/v1`
   - `UPSTREAM_KEY`（机密）：上游的真实 Key
   - `ACCESS_TOKEN`（机密）：自己编一串口令
   - `ALLOWED_ORIGINS`：`https://你的用户名.github.io`
3. **建议绑定自己的域名**（`workers.dev` 在国内经常连不上）。
4. App 里（左上角头像 → 小冰设置）：接入方式选「自建中转」，接口地址填 `https://你的中转域名/v1`，Key 填 `ACCESS_TOKEN`，模型填上游的模型名。

## 四、以后怎么更新

1. 改 `index.html`（可以继续让 Claude 改）。
2. **三处版本号改成同一个新号**（例如 `1.0.0` → `1.1.0`）：
   - `index.html` 里的 `const APP_VERSION="…"`
   - `index.html` 里 `CHANGELOG` 顶部加一行更新说明（她打开后会弹出这句话）
   - `sw.js` 第一行的 `const VERSION = "…"`
3. GitHub 仓库里 **Add file → Upload files**，上传改过的文件覆盖 → Commit。
4. 1–2 分钟后生效。她联网打开 App 就是新版；也可以点右上角「… → 检查更新」。

## 五、本机设置与隐私

- 首次启动需填预产期或孕周起算日。日期按北京时间计算，可以在头像菜单中调整。档案和化验均可留空。
- 旧设备升级前，请在原来使用的入口导出备份，并另外保留日期、基本情况、化验单及重要附件。旧版备份可能缺少页面预置项目。不要卸载或清理网站数据。
- 升级时如能识别本机旧版离线副本，确认属于本人后可勾选沿用。仅补齐未保存的基本情况和化验数据，原有手动记录及已清空项优先。缺少缓存时需自行填写。保存后请核对孕周、记录、用药提醒和附件。
- 首次升级后，分享档案需在「小冰的记忆」中重新开启。未开启时，AI 服务商仍会收到本次输入和主动添加的附件。推荐菜不会自动考虑个人忌口，请自行核对。
- 导出的 JSON 是明文，可能含对话、缩略图和健康记录。请私下保管。备份不含 AI 配置与原始附件，导入旧备份也不会替换本机连接设置。
- 发布前检查网页、清单、说明及提交历史。不要把个人资料、备份、密钥或真实截图放入仓库。禁止搜索引擎收录不能限制访问。

## 六、回归检查

使用 Node.js 18 或更新版本运行 `node tools/privacy.test.cjs`。测试只使用模拟数据，不需要联网。发布前另在测试设备上核对离线升级、已有记录及附件。
