/* 孕期日记 · 位置共享中转 (Cloudflare Worker)
 * 用途：她的鸿蒙手机后台把实时位置上报到这里，你的 iOS 端从这里读取查看。
 * 全程只经过你自己的 Worker，iOS 端不需要定位权限，也不依赖苹果/华为互通。
 *
 * 部署步骤（约 5 分钟，免费）：
 *   1. Cloudflare 控制台 → Workers & Pages → Create → 粘贴本文件。
 *   2. Settings → Variables → KV Namespace Bindings：新建一个 KV，命名空间变量名填 LOC。
 *   3. Settings → Variables → Secrets：加两条
 *        WRITE_TOKEN = 随机长字符串（烧录进她手机的鸿蒙App，用于上报）
 *        READ_TOKEN  = 另一条随机长字符串（填进你 iOS 端「位置」页，用于查看）
 *   4. 两个 TOKEN 都不要提交到 GitHub；仓库是公开的。
 *
 * 接口：
 *   POST /up?k=WRITE_TOKEN   body: {lat,lng,bat,acc,sp}   她的手机调用
 *   GET  /get?k=READ_TOKEN                                 你的 iOS 端调用
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",            // GET 已用 READ_TOKEN 保护
  "Access-Control-Allow-Headers": "content-type,authorization",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};
function json(o, s) {
  return new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", ...CORS } });
}
export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") || url.searchParams.get("k") || "";

    if (url.pathname === "/up" && req.method === "POST") {
      if (!env.WRITE_TOKEN || tok !== env.WRITE_TOKEN) return json({ ok: false, err: "bad token" }, 401);
      let b; try { b = await req.json(); } catch { return json({ ok: false, err: "bad json" }, 400); }
      const lat = +b.lat, lng = +b.lng;
      if (!isFinite(lat) || !isFinite(lng)) return json({ ok: false, err: "bad coord" }, 400);
      const rec = { lat, lng, t: Date.now(), bat: b.bat ?? null, acc: b.acc ?? null, sp: b.sp ?? null };
      await env.LOC.put("cur", JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 7 });
      return json({ ok: true, t: rec.t }, 200);
    }

    if (url.pathname === "/get" && req.method === "GET") {
      if (!env.READ_TOKEN || tok !== env.READ_TOKEN) return json({ ok: false, err: "bad token" }, 401);
      const v = await env.LOC.get("cur");
      return json({ ok: true, loc: v ? JSON.parse(v) : null }, 200);
    }

    return json({ ok: false, err: "not found" }, 404);
  },
};
