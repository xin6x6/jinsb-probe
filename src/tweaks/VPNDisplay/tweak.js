// VPN Display for jinsb (iOS 27), by ApexT: the VPN's name under the clock while a VPN is on.
// ---- VPN name under the clock (ApexT) ----
// When the status bar says a VPN is on (its vpnEntry), a small label goes under the time on the left, with the VPN's name.
// The name is looked for in the places this iOS may keep it; until one answers, the label reads "VPN". Every way tried is
// logged once with "[VPNDisplay]".
const say = (...a) => log("VPNDisplay:", ...a);
const tryDo = (what, fn, d) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return d; } };
const responds = (o, s) => { try { return !!o && !!o.respondsToSelector_(s); } catch (_) { return false; } };
const TAG = 26083201;
const shownState = {};
let lastStatus = null;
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
  if (logged[tag] || !o || typeof o.class !== "function") return; logged[tag] = true;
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
// 0.4: every VPN configuration on the phone, read without callbacks from the NetworkExtension store on disk (an archive
// of NEConfiguration objects); for each name a connection is made (+createConnectionForEnabledEnterpriseConfigurationWithName:)
// and the one whose status is connected (3) is the VPN that is up. The selected configuration is kept as a fallback.
const STORE = ["/Library/Preferences/com.apple.networkextension.plist", "/private/var/preferences/com.apple.networkextension.plist"];
let names = null, namesAt = 0;
// 0.4: NSKeyedUnarchiver could not open the store. 0.4.1 reads it as plain data and as a plain property list (the archive's
// $objects array) and takes every string that could be a configuration's display name; each is then tested for a connection.
function looksLikeName(t) {
  return t.length >= 2 && t.length <= 40 && !/[\/:.@]/.test(t) && !/^[0-9A-F-]{20,}$/i.test(t) && !/^\$|^NS|^NE[A-Z]|^_/.test(t);
}
function configNames() {
  if (names && Date.now() - namesAt < 60000) return names;
  names = []; namesAt = Date.now();
  for (const path of STORE) {
    const data = tryDo("data " + path, () => cls("NSData").dataWithContentsOfFile_(path), null);
    if (!data) { say("store", path, "cannot be read (no data)"); continue; }
    say("store", path, "bytes", Number(data.length()));
    // 0.4.1: readable (27665 bytes) but no $objects came out of the property list call. The archive is a binary plist whose
    // ASCII strings are stored as plain bytes, so the bytes are read as Latin-1 text and every run of name-like characters
    // is a candidate.
    const dict = tryDo("dict " + path, () => cls("NSDictionary").dictionaryWithContentsOfFile_(path), null);
    if (dict) say("store keys:", String(dict.allKeys().componentsJoinedByString_(", ")).slice(0, 300));
    const text = tryDo("latin1 " + path, () => String(cls("NSString").alloc().initWithData_encoding_(data, 5)), "");
    const seen = {};
    for (const m of text.match(/[A-Za-z0-9][A-Za-z0-9 _\-()]{1,39}/g) || []) {
      const t = m.trim();
      if (looksLikeName(t) && !seen[t]) { seen[t] = 1; names.push(t); }
    }
    if (names.length) break;
  }
  if (names.length > 120) names = names.slice(0, 120);
  say("candidate names:", names.length ? names.join(" | ") : "none found");
  return names;
}
function statusOfName(n) {
  const C = cls("NEVPNConnection"), sel = "createConnectionForEnabledEnterpriseConfigurationWithName:";
  if (!C || !responds(C, sel)) return -1;
  const c = C.call(sel, n); if (!c) return -1;
  return Number(tryDo("status " + n, () => c.valueForKey_("status"), -1));
}
const statusSeen = {};
const WAYS = [
  ["connected configuration", () => {
    for (const n of configNames()) {
      const st = statusOfName(n);
      if (statusSeen[n] !== st) { statusSeen[n] = st; say("status", n, st); }
      if (st === 3) return n;
    }
    return null;
  }],
  ["selected configuration", () => {
    const C = cls("NEVPNConnection"); if (!C || !responds(C, "createConnectionForEnabledEnterpriseConfiguration")) return null;
    const c = C.createConnectionForEnabledEnterpriseConfiguration(); if (!c) return null;
    const st = Number(tryDo("status", () => c.valueForKey_("status"), -1));
    if (st !== 3) return null;
    const n = tryDo("configurationName", () => c.valueForKey_("configurationName"), null);
    return n && String(n).length ? String(n) : null;
  }],
];
function vpnName() {
  if (lastName && Date.now() - lastTry < 5000) return lastName;
  lastName = null;
  if (nameWay) { lastTry = Date.now(); const n = tryDo(nameWay[0], nameWay[1], null); if (n) { lastName = n; return n; } }
  if (Date.now() - lastTry < 5000) return null; lastTry = Date.now();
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
    if (!vpnOn(bar)) { if (l0) l0.setHidden_(true); if (shownState[bar.hash()] !== "off") { shownState[bar.hash()] = "off"; say("status bar says no VPN"); } return; }
    const t = timeView(bar); if (!t) { if (l0) l0.setHidden_(true); if (shownState[bar.hash()] !== "notime") { shownState[bar.hash()] = "notime"; say("no clock found in a status bar"); } return; }
    const r = t.convertRect_toView_(t.bounds(), bar), l = labelFor(bar), name = vpnName() || "VPN";
    l.setFont_(cls("UIFont").systemFontOfSize_weight_(fontSize(), 0.3));
    l.setTextColor_((responds(bar, "foregroundColor") ? bar.foregroundColor() : null) || cls("UIColor").labelColor());
    if (String(l.text() || "") !== name) l.setText_(name);
    const w = Math.max(r[2] + 24, 60), h = fontSize() + 3;
    l.setFrame_([r[0] + r[2] / 2 - w / 2, r[1] + r[3] - 1, w, h]);
    l.setHidden_(false);
    const now = name + " @ " + l.frame().map(Math.round).join(",") + " window " + String(bar.window().class());
    if (shownState[bar.hash()] !== now) { shownState[bar.hash()] = now; say("label:", now); }
  });
}
onSwitch(s => { on = s; refresh(); });
onPrefs(refresh);
after(1, refresh);
every(2, refresh);
say("started");
