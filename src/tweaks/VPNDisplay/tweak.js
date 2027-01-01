// VPN Display for jinsb (iOS 27), by ApexT: the VPN's name under the clock while a VPN is on.
// ---- VPN name under the clock (ApexT) ----
// When the status bar says a VPN is on (its vpnEntry), a small label goes under the time on the left, with the VPN's name.
// The name is looked for in the places this iOS may keep it; until one answers, the label reads "VPN". Every way tried is
// logged once with "[VPNDisplay]".
const say = (...a) => log("VPNDisplay:", ...a);
const tryDo = (what, fn, d) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return d; } };
const responds = (o, s) => { try { return !!o && !!o.respondsToSelector_(s); } catch (_) { return false; } };
const TAG = 26083201;
let on = true, probed = false, nameWay = null, lastTry = 0, lastName = null;

function showName() { const v = pref("vpnName"); return v === null || v === undefined ? true : !!v; }
function fontSize() { const v = Number(pref("vpnSize")); return isFinite(v) && v >= 7 && v <= 14 ? v : 9; }

// A string that looks like a VPN name, from an object that may hold one.
function nameOf(o) {
  if (!o) return null;
  for (const s of ["localizedName", "name", "displayName", "serviceName"]) if (responds(o, s)) { const n = tryDo(s, () => o.call(s), null); if (n && String(n).length) return String(n); }
  return null;
}
// 0.1 log: every NetworkExtension call that loads configurations takes a block, and a script cannot pass blocks. So the name
// is read from what is already in memory or on disk without a callback:
//  1. NEConfigurationManager -copyCurrentIndexWithConfigurationIDsExpunged: (the configuration index, read synchronously),
//  2. the Control Center VPN module, which keeps the configuration it shows,
//  3. NEVPNConnection +createConnectionForEnabledEnterpriseConfiguration (the enabled configuration's connection).
// Each is logged once, taken apart, so the next version can go straight to the one that holds the name.
const logged = {};
function dump(tag, o, max) {
  if (logged[tag] || !o) return; logged[tag] = true;
  say(tag, String(o.class()), String(o.description()).replace(/\s+/g, " ").slice(0, max || 600));
  tryDo(tag + " ivars", () => { for (const l of String(o._ivarDescription()).split("\n").slice(1, 25)) say(tag, "  " + l.trim().slice(0, 170)); });
}
function findName(o, depth) {            // a "name" in a dictionary or array, a few levels down
  if (!o || depth > 4) return null;
  if (responds(o, "objectForKey:") && responds(o, "allKeys")) {
    for (const k of ["Name", "name", "LocalizedName", "DisplayName"]) { const v = o.objectForKey_(k); if (v && responds(v, "length") && v.length()) return String(v); }
    for (const k of o.allKeys()) { const n = findName(o.objectForKey_(k), depth + 1); if (n) return n; }
  } else if (responds(o, "count") && responds(o, "objectAtIndex:")) {
    for (let i = 0; i < Math.min(Number(o.count()), 20); i++) { const n = findName(o.objectAtIndex_(i), depth + 1); if (n) return n; }
  }
  return null;
}
const WAYS = [
  ["configuration index", () => {
    const M = cls("NEConfigurationManager"); if (!M) return null; const m = M.sharedManager();
    if (!responds(m, "copyCurrentIndexWithConfigurationIDsExpunged:")) return null;
    const idx = m.copyCurrentIndexWithConfigurationIDsExpunged_(null); dump("index", idx, 900);
    return findName(idx, 0);
  }],
  ["Control Center VPN module", () => {
    for (const n of ["VPNModule", "CCUIVPNModule", "VPNModuleViewController", "CCUIVPNModuleViewController", "VPNControlCenterModule"]) {
      const c = cls(n); if (!c) continue; say("module class", n, "present");
      const inst = views(n)[0]; if (inst) { dump("module " + n, inst); const nm = nameOf(inst); if (nm) return nm; }
      tryDo("map " + n, () => { if (logged["map " + n]) return; logged["map " + n] = true; for (const l of String(c._shortMethodDescription()).split("\n").map(x => x.trim()).filter(x => /name|config|title|vpn/i.test(x)).slice(0, 20)) say("map", n, l.slice(0, 170)); });
    }
    return null;
  }],
  ["enabled connection", () => {
    const C = cls("NEVPNConnection"); if (!C || !responds(C, "createConnectionForEnabledEnterpriseConfiguration")) return null;
    const c = C.createConnectionForEnabledEnterpriseConfiguration(); dump("connection", c);
    return nameOf(c);
  }],
];
function vpnName() {
  if (lastName && Date.now() - lastTry < 30000) return lastName;
  if (nameWay) { lastTry = Date.now(); const n = tryDo(nameWay[0], nameWay[1], null); if (n) { lastName = n; return n; } }
  if (Date.now() - lastTry < 30000) return null; lastTry = Date.now();
  for (const w of WAYS) { const n = tryDo(w[0], w[1], null); if (n) { if (nameWay !== w) say("name from", w[0] + ":", n); nameWay = w; lastName = n; return n; } }
  say("no name found yet"); return null;
}
function vpnOn(bar) {
  const data = tryDo("data", () => (responds(bar, "currentData") ? bar.currentData() : null) || (responds(bar, "currentAggregatedData") ? bar.currentAggregatedData() : null), null);
  const e = data && responds(data, "vpnEntry") ? data.vpnEntry() : null;
  return !!(e && responds(e, "isEnabled") && e.isEnabled());
}
// The time: a status bar string view on the left half whose text is a clock.
function timeView(bar) {
  const bw = bar.bounds()[2]; let found = null, n = 0;
  (function walk(v, d) {
    if (found || d > 10 || ++n > 250) return;
    for (const s of v.subviews()) {
      const name = String(s.class());
      if (/StringView$/.test(name) && responds(s, "text")) {
        const t = String(s.text() || ""), r = s.convertRect_toView_(s.bounds(), bar);
        if (/^\d{1,2}:\d{2}/.test(t) && r[0] < bw / 2) { found = s; return; }
      }
      walk(s, d + 1);
    }
  })(responds(bar, "foregroundView") ? bar.foregroundView() : bar, 0);
  return found;
}
function labelFor(bar) {
  let l = bar.viewWithTag_(TAG);
  if (!l) {
    l = cls("UILabel").alloc().initWithFrame_([0, 0, 90, 12]);
    l.setTag_(TAG); l.setUserInteractionEnabled_(false); l.setTextAlignment_(1); l.setAdjustsFontSizeToFitWidth_(true);
    bar.addSubview_(l);
  }
  return l;
}
function removeAll() { for (const bar of views("STUIStatusBar")) tryDo("remove", () => { const l = bar.viewWithTag_(TAG); if (l) l.removeFromSuperview(); }); }
function refresh() {
  if (!on || !showName()) { removeAll(); return; }
  for (const bar of views("STUIStatusBar")) tryDo("bar", () => {
    if (!bar.window() || bar.isHidden()) return;
    const l0 = bar.viewWithTag_(TAG);
    if (!vpnOn(bar)) { if (l0) l0.setHidden_(true); return; }
    const t = timeView(bar); if (!t) { if (l0) l0.setHidden_(true); return; }
    const r = t.convertRect_toView_(t.bounds(), bar), l = labelFor(bar), name = vpnName() || "VPN";
    l.setFont_(cls("UIFont").systemFontOfSize_weight_(fontSize(), 0.3));
    l.setTextColor_((responds(bar, "foregroundColor") ? bar.foregroundColor() : null) || cls("UIColor").labelColor());
    if (String(l.text() || "") !== name) l.setText_(name);
    const w = Math.max(r[2] + 24, 60), h = fontSize() + 3;
    l.setFrame_([r[0] + r[2] / 2 - w / 2, r[1] + r[3] - 1, w, h]);
    l.setHidden_(false);
  });
}
onSwitch(s => { on = s; refresh(); });
onPrefs(refresh);
after(1, refresh);
every(2, refresh);
say("started");
