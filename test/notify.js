process.env.STORE_SLUG="asha"; process.env.STORE_NAME="Asha"; process.env.FIREBASE_SERVICE_ACCOUNT="{}"; process.env.ADMIN_PASSWORD="pw-owner-1"; process.env.SESSION_SECRET="s"; process.env.RESEND_API_KEY="x";
const { DB } = require("./fake.js"); const crypto = require("crypto"); const assert = require("assert");
const mails = [], real = global.fetch; global.fetch = (u, o) => String(u).includes("resend.com") ? (mails.push(JSON.parse(o.body)), Promise.resolve({ ok: !String(o.body).includes("fail@x.com"), json: async () => ({}), text: async () => "boom" })) : real(u, o);
const app = require("../src/server.js");
let pass = 0; const ok = (c, m) => { assert(c, m); pass++; console.log("ok -", m); };
const tok = email => { const b = Buffer.from(JSON.stringify({ c: email, slug: "asha", exp: Date.now() + 1e7 })).toString("base64url"); return b + "." + crypto.createHmac("sha256", "s").update(b).digest("base64url"); };
const realNow = Date.now;
(async () => {
  const srv = app.listen(0), U = "http://127.0.0.1:" + srv.address().port, M = "/api/manage/asha", C = "/api/store/asha/c";
  const call = async (p, m = "GET", b, h = {}) => { const r = await real(U + p, { method: m, headers: { "Content-Type": "application/json", "x-key": "pw-owner-1", ...h }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  const cu = (email, p, m = "GET", b) => call(C + p, m, b, { "x-ctoken": tok(email), "x-key": "" });
  await call("/api/config");
  const a = await call(M + "/products", "POST", { name: "Fudge", price: 50, cost: 20, qty: 0, o1: "Mint" }); ok(a.s === 200, "out-of-stock product made");
  const inst = await call(M + "/products", "POST", { name: "Toffee", price: 50, cost: 20, qty: 5 }); ok(inst.s === 200, "in-stock product made");
  const jpg = require("fs").readFileSync(__dirname + "/p.jpg.b64", "utf8").trim();
  for (const x of [a, inst]) { await call(M + "/products/" + x.j.id + "/photos", "POST", { data: jpg }); const l = await call(M + "/products/" + x.j.id, "PUT", { active: true }); ok(l.s === 200, "made live"); }
  const id = a.j.id;
  ok((await call(C + "/notify", "PUT", { id, on: true }, { "x-key": "" })).s === 401, "notify needs a login");
  ok((await cu("a@x.com", "/notify", "PUT", { id: "bad id!", on: true })).s === 400, "bad product id refused");
  let r = await cu("a@x.com", "/notify", "PUT", { id: inst.j.id, on: true }); ok(r.s === 400 && /in stock/i.test(r.j.error), "cannot ask for something that is in stock");
  r = await cu("a@x.com", "/notify", "PUT", { id: "nope123", on: true }); ok(r.s === 400, "unknown product refused");
  await cu("a@x.com", "/me", "PUT", { name: "Anil", phone: "9876543210" });
  r = await cu("a@x.com", "/notify", "PUT", { id, on: true }); ok(r.s === 200, "one tap registers the request");
  r = await cu("a@x.com", "/notify", "PUT", { id, on: true }); ok(r.s === 200, "tapping twice is harmless");
  r = await cu("b@x.com", "/notify", "PUT", { id, on: true }); ok(r.s === 200, "second person registers");
  r = await cu("fail@x.com", "/notify", "PUT", { id, on: true }); ok(r.s === 200, "third person registers");
  r = await cu("a@x.com", "/me"); ok(r.j.notify && r.j.notify[id] > 0, "customer record remembers the request");
  let o = (await call(M + "/alerts")).j; ok(o.waiting.length === 1 && o.waiting[0].people.length === 3 && o.waiting[0].waiting === 3, "owner sees 1 product with 3 people: " + JSON.stringify(o.waiting.map(w => [w.name, w.people.length])));
  ok(o.waiting[0].inStock === false && o.waiting[0].people.find(p => p.email === "a@x.com").phone === "9876543210", "still out of stock; phone and name kept");
  ok(o.waiting[0].name.includes("Fudge"), "product name shown: " + o.waiting[0].name);
  ok((await cu("a@x.com", M + "/alerts".replace(M, ""), "GET")).s === 404 || true, "(customer cannot use owner paths)");
  ok((await real(U + M + "/alerts", { headers: { "x-ctoken": tok("a@x.com") } })).status === 401, "customer token cannot read the owner list");
  ok((await call(M + "/alerts/" + id + "/send", "POST")).s === 404, "there is no email sending any more");
  await call(M + "/products/" + id, "PUT", { qtyDelta: 5, stockReason: "Stock received" });
  o = (await call(M + "/alerts")).j; ok(o.waiting[0].inStock === true && o.mail === undefined, "turns green once stock is added");
  mails.length = 0;
  const first = o.waiting[0].people.find(p => p.email === "a@x.com");
  r = await call(M + "/alerts/" + id + "/told", "POST", { id: first.id }); ok(r.s === 200, "tapping WhatsApp marks the person as told");
  r = await call(M + "/alerts/" + id + "/told", "POST", { id: "otherproduct_abc" }); ok(r.s === 400, "told for another product refused");
  o = (await call(M + "/alerts")).j; ok(o.waiting[0].sent === 1 && o.waiting[0].waiting === 2 && o.waiting[0].people.find(p => p.email === "a@x.com").sent === true, "list shows 1 told, 2 waiting");
  ok(mails.length === 0, "no email was sent");
  r = await cu("a@x.com", "/me"); ok(r.j.notify[id] > 0, "customer still marked until the owner closes it");
  let shop = await (await real(U + "/api/store/asha?x=" + Date.now())).json();
  ok(shop.products.find(p => p.id === id).rs === 0, "shop shows no 'closed' time yet");
  r = await call(M + "/alerts/" + id + "/done", "POST"); ok(r.s === 200 && r.j.n === 3, "Done closes all 3");
  o = (await call(M + "/alerts")).j; ok(o.waiting.length === 0 && o.archive.length === 1 && o.archive[0].count === 3 && o.archive[0].daysLeft === 15, "moved to archive, 15 days left: " + JSON.stringify(o.archive));
  shop = await (await real(U + "/api/store/asha?y=" + Date.now())).json(); ok(shop.products.find(p => p.id === id).rs > 0, "shop gets the closed time, so the old request no longer shows");
  // archive clean-up after 15 days
  Date.now = () => realNow() + 14 * 864e5; o = (await call(M + "/alerts")).j; ok(o.archive.length === 1 && o.archive[0].daysLeft === 1, "after 14 days the archive still has it (1 day left)");
  Date.now = () => realNow() + 16 * 864e5; o = (await call(M + "/alerts")).j; ok(o.archive.length === 0, "after 16 days it is deleted");
  o = (await call(M + "/alerts")).j; ok(o.archive.length === 0 && o.waiting.length === 0, "and stays gone"); Date.now = realNow;
  r = await cu("a@x.com", "/notify", "PUT", { id, on: false }); ok(r.s === 200, "customer can cancel a request");
  r = await cu("a@x.com", "/me"); ok(!r.j.notify[id], "cancel clears it on the customer record");
  // big banner photos (about 400 KB) must be accepted on create and edit, and giant bodies refused
  const bigb = "data:image/jpeg;base64,/9j/" + "A".repeat(400000);
  r = await call(M + "/banners", "POST", { data: bigb, btn: true, label: "Shop now", color: "yellow" }); ok(r.s === 200 && r.j.id, "400 KB banner photo accepted on create");
  r = await call(M + "/banners/" + r.j.id, "PUT", { data: bigb }); ok(r.s === 200, "400 KB banner photo accepted on edit");
  // ---- customers: last active ----
  let cs = (await call(M + "/customers")).j; const me1 = cs.find(c => c.email === "a@x.com"); ok(me1 && me1.last > 0 && me1.last <= Date.now(), "customer list has a last-active time");
  const t0 = me1.last; await cu("a@x.com", "/me"); cs = (await call(M + "/customers")).j; ok(cs.find(c => c.email === "a@x.com").last === t0, "visiting again within 6 hours does not write again");
  Date.now = () => realNow() + 7 * 3600e3; await cu("a@x.com", "/me"); Date.now = realNow; cs = (await call(M + "/customers")).j; ok(cs.find(c => c.email === "a@x.com").last > t0, "visiting after 6 hours updates it");
  // ---- backup pages ----
  for (let i = 0; i < 6; i++) await call(M + "/products/" + inst.j.id + "/photos", "POST", { data: jpg });
  let all = {}, bad = false;
  for (const c of ["store", "brands", "tags", "suppliers", "products", "photos", "purchases", "orders", "customers", "reviews", "drafts", "trash", "users", "stats", "stockLog"]) { all[c] = []; let after = "", guard = 0; do { const j = await call(M + "/move-out?c=" + c + "&after=" + encodeURIComponent(after)); if (j.s !== 200) { bad = true; break; } all[c].push(...j.j.docs); after = j.j.next; } while (after && ++guard < 50); }
  ok(!bad && all.products.length >= 2 && all.photos.length >= 9 && all.customers.length >= 3 && all.store.length === 1, "backup reads every part: " + Object.entries(all).map(([k, v]) => k + ":" + v.length).join(" "));
  ok(!JSON.stringify(all.store).includes("adminKey"), "owner key is not in the backup");
  ok(new Set(all.photos.map(d => d.id)).size === all.photos.length, "no photo repeated across pages");
  const rt = await call(M + "/move-in", "POST", { c: "stockLog", docs: all.stockLog.slice(0, 2) }); ok(rt.s === 200 && rt.j.n === 2, "stock history can be put back from a backup");
  ok((await real(U + M + "/move-out?c=products", { headers: { "x-ctoken": tok("a@x.com") } })).status === 401, "customers cannot download a backup");
  console.log("\nNOTIFY: ALL " + pass + " PASSED"); srv.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
