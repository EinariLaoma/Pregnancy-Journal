/**
 * 孕期日记 · AI 中转（Cloudflare Worker）
 * 作用：真正的大模型 Key 存在 Cloudflare 的「机密变量」里，App 只填中转地址 + 访问口令。
 *       也能接不允许网页直连的服务（如通义千问/百炼、智谱、Kimi 等 OpenAI 兼容接口）。
 *
 * 需要在 Worker 的「设置 → 变量和机密」里配置：
 *   UPSTREAM_URL    上游 Base URL，例：https://api.deepseek.com
 *                   或 https://dashscope.aliyuncs.com/compatible-mode/v1
 *   UPSTREAM_KEY    上游 API Key（类型选「机密 Secret」）
 *   ACCESS_TOKEN    自己设一串访问口令，App 的「Key」一栏填它（类型选「机密 Secret」）
 *   ALLOWED_ORIGINS 允许调用的网页来源，例：https://你的用户名.github.io
 *   MODEL           （可选）强制使用的模型名，填了就忽略 App 传来的模型
 *   MAX_TOKENS      （可选）单次回复上限，默认 2000
 *
 * App 里填：接入方式「自建中转」，接口地址 https://你的中转域名/v1 ，Key 填 ACCESS_TOKEN。
 */
export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
    const originOk = allowed.length === 0 || allowed.includes(origin);
    const cors = {
      "Access-Control-Allow-Origin": originOk && origin ? origin : allowed[0] || "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    };
    const json = (status, message) =>
      new Response(JSON.stringify({ error: { message } }), {
        status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
      });

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!originOk) return json(403, "来源网站未被允许（检查 ALLOWED_ORIGINS）");
    if (req.method !== "POST") return json(405, "只支持 POST");

    const url = new URL(req.url);
    if (!url.pathname.endsWith("/chat/completions")) return json(404, "路径应为 /v1/chat/completions");

    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!env.ACCESS_TOKEN || token !== env.ACCESS_TOKEN) return json(401, "访问口令不对");
    if (!env.UPSTREAM_URL || !env.UPSTREAM_KEY) return json(500, "中转未配置 UPSTREAM_URL / UPSTREAM_KEY");

    let body;
    try { body = await req.json(); } catch { return json(400, "请求体不是 JSON"); }
    if (env.MODEL) body.model = env.MODEL;
    const cap = Number(env.MAX_TOKENS || 2000);
    body.max_tokens = Math.min(Number(body.max_tokens) || cap, cap);

    const upstream = await fetch(String(env.UPSTREAM_URL).replace(/\/+$/, "") + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + env.UPSTREAM_KEY },
      body: JSON.stringify(body),
    });

    const headers = new Headers(cors);
    headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/json");
    headers.set("Cache-Control", "no-cache");
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
