// Venue Tracker – Dienst „push-send“: verschickt Glocken-Nachrichten als Push-Mitteilung aufs Handy
// (Web-Push für Browser/Home-Bildschirm und APNs für die iPhone-App).
// GET  …/push-send?op=key  → öffentlicher Schlüssel für die App (erzeugt das Schlüsselpaar beim ersten Mal selbst)
// POST …/push-send {id}    → wird von der Datenbank bei jeder neuen Glocken-Nachricht aufgerufen
// Einstellung im Dashboard: „Enforce JWT verification“ AUS (die Datenbank ruft ohne Anmeldung auf).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

// Dienst-Schlüssel stellt Supabase automatisch bereit (alter oder neuer Name)
function secretKey(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY");
  if (k) return k;
  try { const m = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); const v = Object.values(m)[0]; if (v) return String(v); } catch (_) { /* */ }
  throw new Error("kein Dienst-Schlüssel");
}
console.log("env", ["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SECRET_KEYS"].map((k) => k + ":" + (Deno.env.get(k) ? "ja" : "nein")).join(" "));
const sb = createClient(Deno.env.get("SUPABASE_URL")!, secretKey());
const APP = "https://venuetracker.de/";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };

// ---------- iPhone-App: Apple Push Notification service (APNs) ----------
// Secrets im Dashboard: APNS_KEY_P8 (Inhalt der .p8-Datei), APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID.
// Fehlt eins davon, werden iPhones einfach übersprungen – Web-Push läuft unverändert weiter.
const APNS = {
  p8: Deno.env.get("APNS_KEY_P8") || "", kid: Deno.env.get("APNS_KEY_ID") || "",
  team: Deno.env.get("APNS_TEAM_ID") || "", topic: Deno.env.get("APNS_BUNDLE_ID") || "de.venuetracker.app",
};
const apnsReady = () => !!(APNS.p8 && APNS.kid && APNS.team);
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
let apnsJwt: { token: string; at: number } | null = null;
async function apnsToken(): Promise<string> {
  // Apple erlaubt einen Schlüssel bis 60 Minuten; wir erneuern nach 45
  if (apnsJwt && Date.now() - apnsJwt.at < 45 * 60e3) return apnsJwt.token;
  const pem = APNS.p8.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const iat = Math.floor(Date.now() / 1000);
  const unsigned = b64url(JSON.stringify({ alg: "ES256", kid: APNS.kid })) + "." + b64url(JSON.stringify({ iss: APNS.team, iat }));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned));
  apnsJwt = { token: unsigned + "." + b64url(sig), at: Date.now() };
  return apnsJwt.token;
}
// schickt an ein iPhone; probiert bei Bedarf die andere Umgebung (Xcode-Test = sandbox, TestFlight/App Store = production)
async function apnsSend(dev: { token: string; env: string }, t: { title: string; body: string; url: string }, tag: string): Promise<"ok" | "gone" | "error"> {
  const body = JSON.stringify({ aps: { alert: { title: t.title, body: t.body }, sound: "default", "thread-id": tag.split("-")[0] }, url: t.url, tag });
  const envs = dev.env === "sandbox" ? ["sandbox", "production"] : ["production", "sandbox"];
  for (const env of envs) {
    const host = env === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
    const r = await fetch(`${host}/3/device/${dev.token}`, {
      method: "POST", body,
      headers: { authorization: "bearer " + await apnsToken(), "apns-topic": APNS.topic, "apns-push-type": "alert",
        "apns-priority": "10", "apns-expiration": String(Math.floor(Date.now() / 1000) + 86400), "content-type": "application/json" },
    });
    if (r.ok) { if (env !== dev.env) await sb.from("push_apns").update({ env }).eq("token", dev.token); return "ok"; }
    const reason = (await r.json().catch(() => ({})))?.reason || "";
    if (r.status === 410 || reason === "Unregistered") return "gone";
    if (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic") continue; // andere Umgebung probieren
    console.error("apns", r.status, reason);
    return "error";
  }
  return "gone";
}

async function vapid() {
  const r = await sb.from("push_vapid").select("public_key,private_key").eq("id", 1).maybeSingle();
  if (r.error) throw new Error("vapid lesen: " + r.error.message);
  if (r.data) return r.data;
  const k = webpush.generateVAPIDKeys();
  const w = await sb.from("push_vapid").insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey });
  if (w.error && !/duplicate/i.test(w.error.message)) throw new Error("vapid speichern: " + w.error.message);
  const r2 = await sb.from("push_vapid").select("public_key,private_key").eq("id", 1).single();
  if (r2.error) throw new Error("vapid lesen 2: " + r2.error.message);
  return r2.data;
}

const cat = (t: string) => t === "friend_request" ? "requests" : t === "tagged" ? "tagged" : t === "nearby" ? "nearby" : "other";
const fmt = (d?: string) => d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.slice(8, 10) + "." + d.slice(5, 7) + "." : "";

// Titel = Name der Person (bei Nachrichten vom Admin: „Admin“), Text = was passiert ist
function text(n: any, who: string, en: boolean): { title: string; body: string; url: string } | null {
  const d = n.data || {};
  const at = [d.venue_name, d.city].filter(Boolean).join(" in ");
  const day = d.date ? " (" + fmt(d.date) + ")" : "";
  const team = "Admin";
  switch (n.type) {
    case "friend_request": return { title: who, body: en ? "Wants to be your friend." : "Möchte mit dir befreundet sein.", url: APP + "?open=buddies" };
    case "friend_accepted": return { title: who, body: en ? "Accepted your friend request." : "Hat deine Freundschaftsanfrage angenommen.", url: APP + "?open=buddies" };
    case "tagged": return { title: who, body: en ? `Added you as crew at ${at}${day}.` : `Hat dich bei ${at}${day} als „mit dabei“ eingetragen.`, url: APP + "?open=bell" };
    case "nearby": return { title: who, body: en ? `Is in ${d.city} right now – ${d.venue_name}.` : `Ist gerade auch in ${d.city} – ${d.venue_name}.`, url: APP + "?open=friends" };
    case "achievement_like": return { title: who, body: en ? "Likes your achievement." : "Gefällt deine Errungenschaft.", url: APP + "?open=bell" };
    case "feedback": return { title: team, body: en ? "You have a reply to your feedback." : "Du hast eine Antwort auf dein Feedback.", url: APP + "?open=bell" };
    case "venue_check": case "venue_rename": case "venue_rejected":
      return { title: team, body: en ? `News about your venue ${d.venue_name || ""}.` : `Neuigkeit zu deiner Venue ${d.venue_name || ""}.`, url: APP + "?open=bell" };
    case "user_report": return { title: en ? "Report" : "Meldung", body: en ? `${who} reported ${d.reported_name || "?"}: ${d.reason || ""}` : `${who} hat ${d.reported_name || "?"} gemeldet: ${d.reason || ""}`, url: APP + "?open=bell" };
    default: return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = new URL(req.url);
    const keys = await vapid();
    if (req.method === "GET" && url.searchParams.get("op") === "key")
      return new Response(JSON.stringify({ key: keys.public_key }), { headers: { ...cors, "Content-Type": "application/json" } });
    if (req.method !== "POST") return new Response("nope", { status: 405, headers: cors });

    const { id } = await req.json();
    // genau einmal: nur wenn noch nicht verschickt
    const { data: n } = await sb.from("notifications").update({ pushed_at: new Date().toISOString() })
      .eq("id", id).is("pushed_at", null).select("id,user_id,actor,type,data").maybeSingle();
    if (!n || n.actor === n.user_id) return new Response("skip", { headers: cors });

    const { data: pref } = await sb.from("push_prefs").select("enabled,types,lang").eq("user_id", n.user_id).maybeSingle();
    if (!pref || !pref.enabled || !(pref.types || []).includes(cat(n.type))) return new Response("off", { headers: cors });
    const { data: subs0 } = await sb.from("push_subscriptions").select("endpoint,p256dh,auth").eq("user_id", n.user_id);
    const subs = subs0 || [];
    const { data: apns0 } = apnsReady() ? await sb.from("push_apns").select("token,env").eq("user_id", n.user_id) : { data: [] };
    const apns = apns0 || [];
    if (!subs.length && !apns.length) return new Response("nosub", { headers: cors });

    const { data: p } = await sb.from("profiles").select("username").eq("id", n.actor).maybeSingle();
    const t = text(n, (p && p.username) || "Jemand", pref.lang === "en");
    if (!t) return new Response("type", { headers: cors });

    webpush.setVapidDetails("mailto:venuetrackerapp@gmx.de", keys.public_key, keys.private_key);
    const payload = JSON.stringify({ title: t.title, body: t.body, url: t.url, tag: n.type + "-" + n.id });
    let sent = 0;
    for (const s of subs) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 });
        sent++;
      } catch (e: any) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) await sb.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        else console.error("push", e && e.statusCode, e && e.body);
      }
    }
    for (const d of apns) {
      try {
        const res = await apnsSend(d, t, n.type + "-" + n.id);
        if (res === "ok") sent++;
        else if (res === "gone") await sb.from("push_apns").delete().eq("token", d.token);
      } catch (e) { console.error("apns", e); }
    }
    return new Response(JSON.stringify({ sent }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response("error: " + (e instanceof Error ? e.message : String(e)), { status: 500, headers: cors });
  }
});
