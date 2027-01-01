// Better Dynamic Island for jinsb (iOS 27), by ApexT. Written from scratch.
// Glass: the island's black background views are made clear and a UIVisualEffectView with UIKit's UIGlassEffect is put behind
// the island's content, following its size through autoresizing and its corners through a layoutSubviews hook.
// Notifications: banners are watched where SpringBoard hands them to the banner destination (0.1 only logs them).
const HOST = "SBSystemApertureContainerView", TAG = 0x42D1;
const say = (...a) => log("BDI:", ...a);
const tryDo = (what, fn, d) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return d; } };
const onOff = (k, d) => { const v = pref(k); return v === null || v === undefined ? d : !!v; };
const number = (k, lo, hi, d) => { const v = Number(pref(k)); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const responds = (o, s) => !!o && !!o.respondsToSelector_(s);

let cfg = {}, running = true, cleared = [], hooked = false, probed = false;
function loadCfg() {
  const on = running && onOff("enabled", true);
  cfg = { on, glass: on && onOff("glass", true), dim: number("dim", 0, 0.9, 0.25), notify: on && onOff("notify", true), probe: on && onOff("probe", true) };
}

// ---- glass ----
const isBlack = c => !!c && !!c.isEqual_(cls("UIColor").blackColor());
function clearBlack(v, depth) {
  if (depth > 4 || Number(v.tag()) === TAG) return;
  if (isBlack(v.backgroundColor())) { v.setBackgroundColor_(cls("UIColor").clearColor()); cleared.push(v); }
  for (const s of v.subviews()) clearBlack(s, depth + 1);
}
function glassFor(host) {
  let g = host.viewWithTag_(TAG);
  if (!g) {
    const Glass = cls("UIGlassEffect");
    const effect = Glass ? (responds(Glass, "effectWithStyle:") ? Glass.effectWithStyle_(1) : Glass.alloc().init()) : cls("UIBlurEffect").effectWithStyle_(2);
    g = cls("UIVisualEffectView").alloc().initWithEffect_(effect);
    g.setTag_(TAG); g.setUserInteractionEnabled_(false); g.setAutoresizingMask_(18); g.setFrame_(host.bounds());
    g.setClipsToBounds_(true); host.insertSubview_atIndex_(g, 0);
    say("glass added", Glass ? "UIGlassEffect" : "blur (no UIGlassEffect)");
  }
  g.contentView().setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(0, cfg.dim));
  shape(host, g);
  return g;
}
function shape(host, g) {
  g.setFrame_(host.bounds());
  const r = Number(host.layer().cornerRadius()), b = host.bounds();
  g.layer().setCornerRadius_(r > 0 ? r : Math.min(b[2], b[3]) / 2);
  if (responds(g.layer(), "setCornerCurve:")) g.layer().setCornerCurve_("continuous");
}
function glassOff() {
  for (const v of cleared) tryDo("restore black", () => v.setBackgroundColor_(cls("UIColor").blackColor()));
  cleared = [];
  for (const h of views(HOST)) tryDo("remove glass", () => { const g = h.viewWithTag_(TAG); if (g) g.removeFromSuperview(); });
}
function glassAll() {
  if (!cfg.glass) { glassOff(); return; }
  for (const h of views(HOST)) tryDo("glass", () => { clearBlack(h, 0); glassFor(h); });
}

// ---- probe (once) ----
function tree(v, depth, out) {
  if (out.length > 60) return;
  const bg = v.backgroundColor();
  out.push("  ".repeat(depth) + String(v.class()) + " " + v.frame().map(Math.round).join(",") + (isBlack(bg) ? " BLACK" : "") + (v.isHidden() ? " hidden" : ""));
  if (depth < 6) for (const s of v.subviews()) tree(s, depth + 1, out);
}
function methods(name, re) {
  const c = cls(name); if (!c) { say("probe", name, "missing"); return; }
  const lines = String(c._shortMethodDescription()).split("\n").filter(x => re.test(x));
  say("probe", name, lines.length, "matches");
  for (const x of lines.slice(0, 30)) say("probe", name, x.trim().slice(0, 170));
}
function probe() {
  if (probed || !cfg.probe) return; probed = true;
  const hosts = views(HOST); say("probe", HOST, "count", hosts.length);
  hosts.slice(0, 2).forEach((h, i) => { const out = []; tree(h, 0, out); for (const l of out) say("tree" + i, l); });
  methods("SBNotificationBannerDestination", /presentable|banner|request/i);
  methods("SBAlertProvidedContentElement", /init|content|provider|title|tap|action/i);
  methods("SBUISystemApertureContentProvider", /init|set|title|image|text/i);
  methods("SBSystemApertureController", /register|element|layout|coordinator/i);
}

// ---- notifications (0.1: log only) ----
function describe(p) {
  const req = tryDo("request", () => responds(p, "notificationRequest") ? p.notificationRequest() : null, null);
  if (!req) return String(p.class());
  const content = req.content(), app = responds(req, "sectionIdentifier") ? req.sectionIdentifier() : "?";
  return "app " + String(app) + " title " + String(content.title()) + " message " + String(content.message()).slice(0, 80);
}

function hooks() {
  if (hooked) return; hooked = true;
  if (cls(HOST)) hook(HOST, "layoutSubviews", (self, orig) => {
    const r = orig();
    if (cfg.glass) tryDo("shape", () => { const g = self.viewWithTag_(TAG); if (g) shape(self, g); else { clearBlack(self, 0); glassFor(self); } });
    return r;
  });
  const D = "SBNotificationBannerDestination", S = "presentableWillAppearAsBanner:";
  if (cls(D) && cls(D).instancesRespondToSelector_(S)) hook(D, S, (self, orig, p) => {
    if (cfg.notify) tryDo("banner", () => say("banner", describe(p)));
    return orig();
  });
  else say("no", D, S);
}

function apply() { loadCfg(); tryDo("hooks", hooks); glassAll(); if (cfg.on) after(1, () => tryDo("probe", probe)); }
apply();
onPrefs(apply);
onSwitch(s => { running = s; apply(); });
say("started 0.1");
