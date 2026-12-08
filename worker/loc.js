/* 孕期日记 · 位置共享中转 (Cloudflare Worker) — 按需触发版
 * 省电设计：她的手机平时不定位，GPS 全程关闭；只在你 iPhone 端点「刷新定位」时，
 * 她的手机才取一次位置并上报。她的手机后台只做一个极轻的「是否需要定位」轮询。
 *
 * 全程只经过你自己的 Worker，iPhone 端不需要定位权限，也不依赖苹果/华为互通。
 *
 * 部署步骤（约 5 分钟，免费）：
 *   1. Cloudflare 控制台 → Workers & Pages → Create → 粘贴本文件。
 *   2. Settings → Variables → KV Namespace Bindings：新建 KV，命名空间变量名填 LOC。
 *   3. Settings → Variables → Secrets：
 *        WRITE_TOKEN = 随机长字符串（烧录进她手机的鸿蒙App，用于上报与轮询）
 *        READ_TOKEN  = 另一条随机长字符串（填进你 iOS 端「位置」页，用于查看与呼叫）
 *   4. 两个 TOKEN 都不要提交到 GitHub；仓库是公开的。
 *
 * 接口：
 *   GET  /poll?k=WRITE_TOKEN   她的手机每 60 秒问一次：{ok,need}；need=true 时才去定位
 *   POST /up?k=WRITE_TOKEN      她的手机取到位置后上报：body {lat,lng,bat,acc,sp}
 *   POST /ask?k=READ_TOKEN      你点「刷新定位」时调用，发起一次请求：{ok,ask}
 *   GET  /get?k=READ_TOKEN      你查看最新位置：{ok,loc}
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type,authorization",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};
function json(o, s) {
  return new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", ...CORS } });
}
const ASK_LIVE_MS = 10 * 60 * 1000; // 一次「刷新」请求 10 分钟内有效，期间她手机未取到位置会继续尝试

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") || url.searchParams.get("k") || "";

    // 她的手机：问是否需要定位（极轻，GPS 不开）
    if (url.pathname === "/poll" && req.method === "GET") {
      if (!env.WRITE_TOKEN || tok !== env.WRITE_TOKEN) return json({ ok: false, err: "bad token" }, 401);
      const askS = await env.LOC.get("ask"); const ask = askS ? +askS : 0;
      const curS = await env.LOC.get("cur"); const curT = curS ? (JSON.parse(curS).t || 0) : 0;
      const need = ask > curT && (Date.now() - ask) < ASK_LIVE_MS;
      return json({ ok: true, need, ask }, 200);
    }

    // 她的手机：上报一次位置
    if (url.pathname === "/up" && req.method === "POST") {
      if (!env.WRITE_TOKEN || tok !== env.WRITE_TOKEN) return json({ ok: false, err: "bad token" }, 401);
      let b; try { b = await req.json(); } catch { return json({ ok: false, err: "bad json" }, 400); }
      const lat = +b.lat, lng = +b.lng;
      if (!isFinite(lat) || !isFinite(lng)) return json({ ok: false, err: "bad coord" }, 400);
      const rec = { lat, lng, t: Date.now(), bat: b.bat ?? null, acc: b.acc ?? null, sp: b.sp ?? null };
      await env.LOC.put("cur", JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 7 });
      return json({ ok: true, t: rec.t }, 200);
    }

    // 你：发起一次「刷新定位」请求
    if (url.pathname === "/ask" && req.method === "POST") {
      if (!env.READ_TOKEN || tok !== env.READ_TOKEN) return json({ ok: false, err: "bad token" }, 401);
      const t = Date.now();
      await env.LOC.put("ask", String(t), { expirationTtl: 60 * 30 });
      return json({ ok: true, ask: t }, 200);
    }

    // 你：查看最新位置
    if (url.pathname === "/get" && req.method === "GET") {
      if (!env.READ_TOKEN || tok !== env.READ_TOKEN) return json({ ok: false, err: "bad token" }, 401);
      const v = await env.LOC.get("cur");
      return json({ ok: true, loc: v ? JSON.parse(v) : null }, 200);
    }

    return json({ ok: false, err: "not found" }, 404);
  },
};
