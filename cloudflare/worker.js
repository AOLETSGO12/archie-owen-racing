// Cloudflare Pages advanced-mode worker for archieowenracing.com.
// Keeps the two Netlify Function URLs working unchanged (the Stripe webhook is registered
// in Stripe at /.netlify/functions/stripe-webhook), with Workers KV in place of Netlify Blobs.
// Everything else is served from the static files (env.ASSETS). See _routes.json.
import { describeSession, buildEmails } from "../netlify/functions/lib/welcome-content.mjs";
import { buildMessage, smtpSession } from "./smtp.js";

const CHAMPIONSHIPS = ["british", "saudi", "ft4", "cez"];
const SLOTS = ["carnose", "carchassis", "carlowerpod", "sidepod", "helmetleft", "helmetright"];

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");

async function validSignature(payload, header, secret) {
  if (!header || !secret) return false;
  const parts = {}; const v1s = [];
  for (const p of header.split(",")) { const [k, v] = p.split("="); if (k === "v1") v1s.push(v); else parts[k] = v; }
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) >= 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const want = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${parts.t}.${payload}`)));
  // constant-time compare against each v1 signature
  return v1s.some(given => {
    if (!given || given.length !== want.length) return false;
    let diff = 0; for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ given.charCodeAt(i);
    return diff === 0;
  });
}

export function slotsFromReference(ref) {
  const [champ, , slotPart] = String(ref ?? "").split("_");
  const champs = champ === "full" ? CHAMPIONSHIPS : CHAMPIONSHIPS.filter(c => c === champ);
  const slots = String(slotPart ?? "").split("-").filter(s => SLOTS.includes(s));
  return champs.flatMap(c => slots.map(s => `${c}:${s}`));
}

async function sendEmails(session, env) {
  const user = env.ZOHO_SMTP_USER, pass = env.ZOHO_SMTP_PASS;
  if (!(user && pass)) return "skipped: no SMTP settings";
  const info = describeSession(session);
  if (!info.email) return "skipped: no customer email";
  const mail = buildEmails(info);
  const from = `"Archie Owen Racing" <${user}>`;
  await smtpSession({ host: env.ZOHO_SMTP_HOST || "smtppro.zoho.uk", port: 465, user, pass }, async send => {
    await send({ fromAddr: user, rcpt: info.email, message: buildMessage({ from, to: info.email, replyTo: from, ...mail.welcome }) });
    await send({ fromAddr: user, rcpt: user, message: buildMessage({ from, to: user, ...mail.notice }) });
  });
  return "sent";
}

const getJSON = async (env, key) => (await env.SPONSORSHIP.get(key, { type: "json" })) ?? [];

// The public site can be served from another host (GitHub Pages on archieowenracing.com), which calls
// these endpoints cross-origin, so allow the site's own origins.
const ALLOWED_ORIGINS = ["https://archieowenracing.com", "https://www.archieowenracing.com", "http://archieowenracing.com", "http://www.archieowenracing.com", "https://archie-owen-racing.pages.dev", "https://aoletsgo12.github.io"];
const allowedOrigin = o => !!o && (ALLOWED_ORIGINS.includes(o) || /^https:\/\/[a-z0-9-]+\.archie-owen-racing\.pages\.dev$/.test(o));
function cors(req) {
  const o = req.headers.get("Origin");
  return allowedOrigin(o) ? { "Access-Control-Allow-Origin": o, "Vary": "Origin" } : { "Vary": "Origin" };
}

async function availability(req, env) {
  return Response.json({ sold: await getJSON(env, "sold") }, { headers: { "Cache-Control": "no-store", ...cors(req) } });
}

// Website forms (partnership enquiry, checkout details, sponsor logo upload). Netlify Forms are off,
// so submissions are kept in KV (keys "form:<form-name>:<time>:<id>", uploaded logo at "<key>:file")
// and, when the Zoho SMTP settings are present, emailed to the site inbox.
const FORMS = ["partnership-enquiry", "sponsor-checkout", "sponsor-logo"];
const MAX_FILE = 8 * 1024 * 1024;

function siteOrigin(req) {
  const o = req.headers.get("Origin");
  if (allowedOrigin(o)) return o;
  try { const r = new URL(req.headers.get("Referer")).origin; if (allowedOrigin(r)) return r; } catch {}
  return "https://archieowenracing.com";
}

async function emailForm(env, name, fields, fileInfo, key) {
  const user = env.ZOHO_SMTP_USER, pass = env.ZOHO_SMTP_PASS;
  if (!(user && pass)) return "skipped: no SMTP settings";
  const titles = { "partnership-enquiry": "New partnership enquiry", "sponsor-checkout": "Checkout started", "sponsor-logo": "Sponsor logo uploaded" };
  const lines = Object.entries(fields).map(([k, v]) => `${k}: ${v}`);
  if (fileInfo) lines.push("", `Logo file: ${fileInfo.filename} (${fileInfo.type || "unknown type"}, ${Math.round(fileInfo.size / 1024)} KB), saved in Cloudflare KV "archie-owen-racing-sponsorship" at key ${key}:file`);
  const from = `"Archie Owen Racing website" <${user}>`;
  const subject = `${titles[name]}${fields.company ? ": " + fields.company : fields.name ? ": " + fields.name : ""}`;
  await smtpSession({ host: env.ZOHO_SMTP_HOST || "smtppro.zoho.uk", port: 465, user, pass }, send =>
    send({ fromAddr: user, rcpt: user, message: buildMessage({ from, to: user, replyTo: fields.email || undefined, subject, text: lines.join("\n") }) }));
  return "sent";
}

async function formSubmit(req, env, ctx) {
  const ajax = new URL(req.url).searchParams.has("ajax");
  const done = () => ajax ? new Response(null, { status: 204, headers: cors(req) })
    : Response.redirect(siteOrigin(req) + "/thanks.html", 303);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors(req), "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors(req) });
  let data;
  try { data = await req.formData(); } catch { return new Response("Bad form data", { status: 400, headers: cors(req) }); }
  const name = String(data.get("form-name") || "");
  if (!FORMS.includes(name)) return new Response("Unknown form", { status: 400, headers: cors(req) });
  if (data.get("company-website")) return done(); // honeypot: quietly drop bots
  const fields = {}; let file = null;
  for (const [k, v] of data.entries()) {
    if (k === "form-name" || k === "company-website") continue;
    if (typeof v === "string") fields[k] = v.slice(0, 5000);
    else if (name === "sponsor-logo" && v && v.size) file = v;
  }
  if (file && file.size > MAX_FILE) return new Response("Logo file is over 8 MB. Please email it to archie@archieowenracing.com instead.", { status: 413, headers: cors(req) });
  const at = new Date().toISOString();
  const key = `form:${name}:${at}:${crypto.randomUUID().slice(0, 8)}`;
  const fileInfo = file ? { filename: file.name, type: file.type, size: file.size } : null;
  await env.SPONSORSHIP.put(key, JSON.stringify({ form: name, at, origin: req.headers.get("Origin"), fields, file: fileInfo }));
  if (file) await env.SPONSORSHIP.put(key + ":file", await file.arrayBuffer(), { metadata: fileInfo });
  ctx.waitUntil(emailForm(env, name, fields, fileInfo, key).then(r => console.log("form email:", r), err => console.error("form email failed:", err.message)));
  return done();
}

async function stripeWebhook(req, env) {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const payload = await req.text();
  if (!(await validSignature(payload, req.headers.get("stripe-signature"), env.STRIPE_WEBHOOK_SECRET))) {
    return new Response("Bad signature", { status: 400 });
  }
  const event = JSON.parse(payload);
  if (event.type === "checkout.session.completed" && event.data.object.payment_status === "paid") {
    const session = event.data.object;
    const newly = slotsFromReference(session.client_reference_id);
    if (newly.length) {
      const sold = await getJSON(env, "sold");
      await env.SPONSORSHIP.put("sold", JSON.stringify([...new Set([...sold, ...newly])]));
    }
    // Stripe can deliver the same event more than once: only email each checkout once.
    const emailed = await getJSON(env, "emailed");
    if (!emailed.includes(session.id)) {
      try {
        const result = await sendEmails(session, env);
        if (result === "sent") await env.SPONSORSHIP.put("emailed", JSON.stringify([...emailed, session.id].slice(-500)));
        console.log("welcome email:", result);
      } catch (err) {
        // Don't fail the webhook (the spot is already marked sold); log so it shows in Cloudflare logs.
        console.error("welcome email failed:", err.message);
      }
    }
  }
  return new Response("ok");
}

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    const path = pathname.replace(/\/+$/, "");
    if (path === "/.netlify/functions/availability") return availability(req, env);
    if (path === "/.netlify/functions/form") return formSubmit(req, env, ctx);
    if (path === "/.netlify/functions/stripe-webhook") return stripeWebhook(req, env);
    return env.ASSETS.fetch(req);
  },
};
