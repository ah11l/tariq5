export default {
  async fetch(r, e) {
    const h = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*"};
    if (r.method === "OPTIONS") return new Response(null, {headers: h});
    if (r.method !== "POST") return new Response("OK", {headers: h});
    const b = await r.text();
    const models = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.1-flash-lite"];
    let x, t = "";
    for (const m of models) {
      x = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${e.GEMINI_API_KEY}`, {
        method: "POST", headers: {"Content-Type":"application/json"}, body: b
      });
      t = await x.text();
      if (x.ok || (x.status !== 429 && x.status !== 404)) break;
    }
    return new Response(t, {status: x.status, headers: {...h, "Content-Type":"application/json"}});
  }
};
