/* 孕期日记 · Service Worker
 * 每次发布新版本：把下面的 VERSION 改一下（与 index.html 里的 APP_VERSION 保持一致），
 * 浏览器检测到 sw.js 字节变化就会安装新版本，App 里会弹出「有新版本」提示。
 */
const VERSION = "1.9.2";
const CACHE = "pk-diary-" + VERSION;
const CORE = [
  "./",
  "./index.html",
  "./watercolor.webp",
  "./manifest.webmanifest",
  "./icons/favicon.svg",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

const ATLAS = ["./atlas/ow4.png","./atlas/ow8.png","./atlas/ow12.png","./atlas/ow16.png","./atlas/ow20.png","./atlas/ow24.png","./atlas/ow32.png","./atlas/ow36.png","./atlas/ow39.png","./atlas/scan12.png","./atlas/us20.png","./atlas/us29.png"];
self.addEventListener("install", (e) => {
  self.skipWaiting();   // 页面是网络优先，新 SW 直接接管，不需要用户手动刷新
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" }))).then(() => Promise.allSettled(ATLAS.map(u => c.add(new Request(u, {cache:"reload"}))))))
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("pk-diary-") && k !== CACHE && !/^pk-diary-1\.(?:[0-6]\.\d+|7\.[01])$/.test(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Preserve the old offline copy until local setup has succeeded. No remote recovery.
self.addEventListener("message", (ev) => {
  if (ev.data?.type !== "pj-local-ready" || !ev.source?.url?.startsWith(self.registration.scope)) return;
  ev.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(k => /^pk-diary-1\.(?:[0-6]\.\d+|7\.[01])$/.test(k) && k !== CACHE)
    .map(k => caches.delete(k)))));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;                       // AI 接口是 POST，不经过缓存
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;        // 跨域请求（大模型 API 等）一律直连
  if (url.pathname.endsWith("/atlas/reading.json")) return;
  if (url.searchParams.has("t")) return;                  // 「检查更新」带 ?t= 时间戳，直接走网络，不用缓存兜底

  // 页面本身：网络优先（联网时总拿最新版），3.5 秒超时或离线回退缓存
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    e.respondWith(networkFirst(req, e));
    return;
  }
  // 图标、manifest 等静态资源：先用缓存，后台顺带更新
  e.respondWith(staleWhileRevalidate(req));
});

async function networkFirst(req, ev) {
  const cache = await caches.open(CACHE);
  // v1.1.0：网络慢（国内访问 github.io 常超过几秒）时先用缓存打开，但下载不中断，
  // 下载完写进缓存 → 下次打开就是新版（旧版超时会直接取消下载，导致一直停在旧版本）
  const net = fetch(req, { cache: "no-cache" }).then(async (res) => {
    if (res && res.ok) await cache.put("./index.html", res.clone());
    return res;
  });
  if (ev) ev.waitUntil(net.catch(() => {}));
  const timeout = new Promise((r) => setTimeout(() => r(null), 4000));
  try {
    const first = await Promise.race([net, timeout]);
    if (first && first.ok) return first;
    // v1.6.0：服务器临时返回 404/5xx 时不要把错误页给用户，先用缓存
    if (first) { const h0 = (await cache.match("./index.html")) || (await cache.match("./")); return h0 || first; }
  } catch (err) {}
  const hit = (await cache.match("./index.html")) || (await cache.match("./"));
  if (hit) return hit;
  try { return await net; } catch (err) {
    return new Response("<h3 style='font-family:sans-serif'>离线且没有缓存，请联网后再打开一次。</h3>",
      { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const net = fetch(req).then((res) => {
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  }).catch(() => hit);
  return hit || net;
}
