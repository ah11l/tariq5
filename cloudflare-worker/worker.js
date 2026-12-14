// طريق المعرفة — وسيط الذكاء الاصطناعي
// حماية أساسية: حد لحجم الطلب وشكله، وحد معدل لكل عنوان IP.
// ملاحظة: حد المعدل بالذاكرة لكل نسخة Worker، فهو تخفيف للإساءة لا حماية كاملة.
// للحماية الأقوى فعّل Rate Limiting من لوحة Cloudflare على هذا الـWorker.

const MAX_BODY_BYTES = 200_000;
const RATE_LIMIT = 30; // طلبات بالدقيقة لكل IP
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const windowStart = now - 60_000;
  const list = (hits.get(ip) || []).filter((t) => t > windowStart);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_LIMIT;
}

export default {
  async fetch(r, e) {
    const h = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    };
    if (r.method === "OPTIONS") return new Response(null, { headers: h });
    if (r.method !== "POST") {
      return new Response(JSON.stringify({ error: "method_not_allowed" }), {
        status: 405,
        headers: { ...h, "Content-Type": "application/json" },
      });
    }
    const ip = r.headers.get("CF-Connecting-IP") || "unknown";
    if (rateLimited(ip)) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { ...h, "Content-Type": "application/json", "Retry-After": "60" },
      });
    }
    const raw = await r.text();
    if (raw.length > MAX_BODY_BYTES) {
      return new Response(JSON.stringify({ error: "body_too_large" }), {
        status: 413,
        headers: { ...h, "Content-Type": "application/json" },
      });
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return new Response(JSON.stringify({ error: "invalid_json" }), {
        status: 400,
        headers: { ...h, "Content-Type": "application/json" },
      });
    }
    // لا نمرر إلا حقول طلب Gemini المعروفة، وبحدود معقولة
    if (!Array.isArray(parsed.contents) || parsed.contents.length === 0 || parsed.contents.length > 20) {
      return new Response(JSON.stringify({ error: "invalid_contents" }), {
        status: 400,
        headers: { ...h, "Content-Type": "application/json" },
      });
    }
    const body = { contents: parsed.contents };
    if (parsed.systemInstruction) body.systemInstruction = parsed.systemInstruction;
    if (parsed.generationConfig) body.generationConfig = parsed.generationConfig;
    if (parsed.safetySettings) body.safetySettings = parsed.safetySettings;

    const models = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.1-flash-lite"];
    let x, t = "";
    for (const m of models) {
      x = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${e.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      t = await x.text();
      if (x.ok || (x.status !== 429 && x.status !== 404)) break;
    }
    return new Response(t, {
      status: x.status,
      headers: { ...h, "Content-Type": "application/json" },
    });
  },
};
