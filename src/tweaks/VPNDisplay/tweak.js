// VPN Display for jinsb (iOS 27), by ApexT: the VPN's name under the clock while a VPN is on.
// ---- VPN name under the clock (ApexT) ----
// When the status bar says a VPN is on (its vpnEntry), a small label goes under the time on the left, with the VPN's name.
// The name is looked for in the places this iOS may keep it; until one answers, the label reads "VPN". Every way tried is
// logged once with "[VPNDisplay]".
const say = (...a) => log("VPNDisplay:", ...a);
const tryDo = (what, fn, d) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return d; } };
const responds = (o, s) => { try { return !!o && !!o.respondsToSelector_(s); } catch (_) { return false; } };
const TAG = 26083201;
let on = true, probed = false, nameWay = null;

function showName() { const v = pref("vpnName"); return v === null || v === undefined ? true : !!v; }
function fontSize() { const v = Number(pref("vpnSize")); return isFinite(v) && v >= 7 && v <= 14 ? v : 9; }

// A string that looks like a VPN name, from an object that may hold one.
function nameOf(o) {
  if (!o) return null;
  for (const s of ["localizedName", "name", "displayName", "serviceName"]) if (responds(o, s)) { const n = tryDo(s, () => o.call(s), null); if (n && String(n).length) return String(n); }
  return null;
}
// Candidates, each a function that returns a name or null. The first that answers is kept.
const WAYS = [
  ["NEConfigurationManager current", () => {
    const M = cls("NEConfigurationManager"); if (!M) return null; const m = M.sharedManager();
    for (const s of ["currentConfiguration", "activeConfiguration"]) if (responds(m, s)) { const n = nameOf(m.call(s)); if (n) return n; }
    const list = responds(m, "configurations") ? m.configurations() : null;
    if (list) for (const c of (list.allValues ? list.allValues() : list)) { const vpn = responds(c, "VPN") ? c.VPN() : null; if (vpn && responds(vpn, "isEnabled") && vpn.isEnabled()) { const n = nameOf(c); if (n) return n; } }
    return null;
  }],
  ["VPNConnectionStore", () => {
    const S = cls("VPNConnectionStore"); if (!S) return null; const s = S.sharedInstance();
    for (const k of ["currentConnection", "activeConnection"]) if (responds(s, k)) { const n = nameOf(s.call(k)); if (n) return n; }
    return null;
  }],
  ["SBTelephonyManager vpn", () => {
    const T = cls("SBTelephonyManager"); if (!T) return null; const t = T.sharedTelephonyManager();
    for (const k of ["vpnConnectionName", "currentVPNName"]) if (responds(t, k)) { const n = t.call(k); if (n) return String(n); }
    return null;
  }],
];
function probe() {
  if (probed) return; probed = true;
  for (const n of ["NEConfigurationManager", "NEVPNManager", "VPNConnectionStore", "VPNConfiguration", "SBVPNStatusManager", "STVPNStatusDomain", "NEVPNConnection"]) {
    const c = cls(n); say("class", n, c ? "present" : "missing");
    if (c) tryDo("map " + n, () => { for (const l of String(c._shortMethodDescription()).split("\n").map(x => x.trim()).filter(x => /name|current|active|shared|configuration|connection|status/i.test(x)).slice(0, 25)) say("map", n, l.slice(0, 170)); });
  }
}
function vpnName() {
  if (nameWay) { const n = tryDo(nameWay[0], nameWay[1], null); if (n) return n; }
  for (const w of WAYS) { const n = tryDo(w[0], w[1], null); if (n) { if (nameWay !== w) say("name from", w[0] + ":", n); nameWay = w; return n; } }
  return null;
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
after(1, () => { tryDo("probe", probe); refresh(); });
every(2, refresh);
say("started");
