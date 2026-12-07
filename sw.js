/* 孕期日记 · Service Worker
 * 每次发布新版本：把下面的 VERSION 改一下（与 index.html 里的 APP_VERSION 保持一致），
 * 浏览器检测到 sw.js 字节变化就会安装新版本，App 里会弹出「有新版本」提示。
 */
const VERSION = "1.0.3";
const CACHE = "pk-diary-" + VERSION;
const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/favicon.svg",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

self.addEventListener("install", (e) => {
  self.skipWaiting();   // 页面是网络优先，新 SW 直接接管，不需要用户手动刷新
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" }))))
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("pk-diary-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;                       // AI 接口是 POST，不经过缓存
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;        // 跨域请求（大模型 API 等）一律直连

  // 页面本身：网络优先（联网时总拿最新版），3.5 秒超时或离线回退缓存
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    e.respondWith(networkFirst(req));
    return;
  }
  // 图标、manifest 等静态资源：先用缓存，后台顺带更新
  e.respondWith(staleWhileRevalidate(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(req, { cache: "no-cache", signal: ctrl.signal });
    clearTimeout(t);
    if (res && res.ok) cache.put("./index.html", res.clone());
    return res;
  } catch (err) {
    return (await cache.match("./index.html")) || (await cache.match("./")) ||
      new Response("<h3 style='font-family:sans-serif'>离线且没有缓存，请联网后再打开一次。</h3>",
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
