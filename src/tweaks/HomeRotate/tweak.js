// All rotations are absolute and scoped to the Home Screen hierarchy.
const device = cls("UIDevice").currentDevice();
const app = cls("UIApplication").sharedApplication();
const manager = cls("SBIconController").sharedInstance().iconManager();
const lock = cls("SBLockScreenManager").sharedInstance();
const identity = [1, 0, 0, 1, 0, 0];
const turns = {3: [0, 1, -1, 0, 0, 0], 4: [0, -1, 1, 0, 0, 0]};
let session = null;
let stop = null;
let pending = 0;
let dirty = false;
let inApp = false;

function matches(a, b) {
  return a && a.length === b.length && b.every((v, i) => Math.abs(a[i] - v) < 0.001);
}

function restoreActions(actions) {
  while (actions.length) {
    try { actions.pop()(); }
    catch (error) { log("HomeRotate restore", String(error)); }
  }
}

function restore() {
  const old = session;
  session = null;
  if (!old) return;
  restoreActions(old.items);
  restoreActions(old.undo);
  log("HomeRotate portrait");
}

function relayout(root, edge) {
  root.setDockEdge_(edge);
  root.updateDockViewOrientation();
  root.setNeedsLayout();
  root.layoutIfNeeded();
}

// Pack large widgets first. A page with fragmentation can use extra rows.
// The icon model, ordering on disk and widget sizes stay under system control.
function pack(items, columns) {
  const taken = new Set();
  let rows = 0;
  const order = items.slice().sort((a, b) => b.w * b.h - a.w * a.h);
  for (const item of order) {
    for (let start = 0; ; start++) {
      if (start % columns + item.w > columns) continue;
      const slots = [];
      for (let y = 0; y < item.h; y++) {
        for (let x = 0; x < item.w; x++) slots.push(start + x + y * columns);
      }
      if (slots.some(slot => taken.has(slot))) continue;
      slots.forEach(slot => taken.add(slot));
      item.x = start % columns;
      item.y = Math.floor(start / columns);
      rows = Math.max(rows, item.y + item.h);
      break;
    }
  }
  return rows;
}

function placeList(list, dock) {
  const bounds = list.bounds();
  const columns = dock ? 1 : 6;
  const items = [];
  for (const view of list.subviews()) {
    if (!view.isKindOfClass_(cls("SBIconView"))) continue;
    const size = view.bounds();
    if (!(size[2] > 0 && size[3] > 0)) continue;
    const w = dock ? 1 : Math.min(columns, Math.max(1, Math.round(size[2] / 90)));
    const h = dock ? 1 : Math.min(6, Math.max(1, Math.round(size[3] / 100)));
    items.push({view, size, w, h, center: view.center()});
  }
  if (!items.length) return;
  items.sort((a, b) => a.center[1] - b.center[1] || a.center[0] - b.center[0]);
  const rows = Math.max(4, pack(items, columns));
  const inset = dock ? 12 : 38;
  const width = (bounds[2] - 2 * inset) / columns;
  const height = (bounds[3] - (dock ? 32 : 86)) / rows;
  if (!(width > 0 && height > 0)) return;
  for (const item of items) {
    const {view, size, center, x, y, w, h} = item;
    if (!matches(view.transform(), identity)) continue;
    const scale = Math.min(1, (width * w - 6) / size[2], (height * h - 4) / size[3]);
    if (scale <= 0) throw Error("Invalid slot");
    const dx = inset + (x + w / 2) * width - center[0];
    const dy = (dock ? 16 : 36) + (y + h / 2) * height - center[1];
    // Translation and uniform fit only. Rotation belongs to the root.
    const fit = [scale, 0, 0, scale, dx, dy];
    session.items.push(() => {
      if (matches(view.transform(), fit)) view.setTransform_(identity);
    });
    view.setTransform_(fit);
  }
}

function layoutPages() {
  const {root, items} = session;
  restoreActions(items);
  for (const list of views("SBIconListView")) {
    if (!list.isDescendantOfView_(root)) continue;
    const dock = list.isKindOfClass_(cls("SBDockIconListView"));
    if (!dock && Number(list.iconColumnsForCurrentOrientation()) !== 4) continue;
    placeList(list, dock);
  }
  dirty = false;
  log("HomeRotate 0.5 fitted", items.length, "root", JSON.stringify(root.bounds()));
}

function statusBar(root, turn, width, height) {
  // A shared status window may also draw over apps. Only move a bar owned
  // by the home window. A bar inside the root already inherits its turn.
  for (const bar of views("STUIStatusBar")) {
    if (!bar.isDescendantOfView_(root.window()) || bar.isDescendantOfView_(root)) continue;
    if (!matches(bar.transform(), identity)) continue;
    const bounds = bar.bounds();
    const center = bar.center();
    const parent = bar.superview();
    if (!parent || parent.bounds()[3] < height - 1) continue;
    session.undo.push(() => {
      bar.setTransform_(identity);
      bar.setBounds_(bounds);
      bar.setCenter_(center);
    });
    bar.setBounds_([0, 0, height - 96, bounds[3]]);
    bar.setCenter_([turn[1] > 0 ? width - 18 : 18, height / 2]);
    bar.setTransform_(turn);
    log("HomeRotate home status bar");
    return;
  }
  log("HomeRotate no separate home-owned status bar");
}

function landscape(direction) {
  const root = manager.rootFolderController().rootFolderView();
  if (!root || !root.window() || !matches(root.transform(), identity)) return;
  const bounds = root.bounds();
  const width = bounds[2], height = bounds[3];
  if (!(height > width && width > 300)) return;
  const edge = Number(root.dockEdge());
  const turn = turns[direction];
  session = {root, direction, items: [], undo: []};
  session.undo.push(() => {
    root.setTransform_(identity);
    root.setBounds_(bounds);
    relayout(root, edge);
  });
  root.setBounds_([0, 0, height, width]);
  root.setTransform_(turn);
  relayout(root, 8);
  layoutPages();
  try {
    statusBar(root, turn, width, height);
  } catch (error) {
    log("HomeRotate status bar", String(error));
  }
  for (const name of ["SBHPageControl", "SBIconListPageControl", "SBHSearchPillView"]) {
    if (!cls(name)) continue;
    for (const control of views(name)) {
      log("HomeRotate control", name, "inside root", control.isDescendantOfView_(root),
          JSON.stringify(control.frame()));
    }
  }
}

function update() {
  try {
    const raw = Number(device.orientation());
    const active = session ? session.direction : 0;
    const next = raw === 0 || raw === 5 || raw === 6 ? active : (turns[raw] ? raw : 0);
    if (inApp || !next || lock.isUILocked() || manager.isEditing()) {
      pending = 0;
      restore();
      return;
    }
    if (active !== next) {
      if (pending !== next) {
        pending = next;
        return;
      }
      restore();
      landscape(next);
    } else if (dirty) layoutPages();
  } catch (error) {
    log("HomeRotate 0.5 stopped", String(error));
    enable(false);
  }
}

function enable(on) {
  if (stop) {
    stop();
    stop = null;
    restore();
    device.endGeneratingDeviceOrientationNotifications();
  }
  pending = 0;
  if (!on) return;
  if (app.call("respondsToSelector:", "_accessibilityFrontMostApplication")) {
    inApp = !!app.call("_accessibilityFrontMostApplication");
  }
  device.beginGeneratingDeviceOrientationNotifications();
  stop = every(0.35, update);
}

hook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {
  try {
    inApp = !!display && !!display.call("respondsToSelector:", "bundleIdentifier");
  } catch (error) {
    inApp = true;
    log("HomeRotate foreground", String(error));
  }
  if (inApp) restore();
  pending = 0;
  orig();
});
hook("SBIconListView", "didAddIconView:", (self, orig) => {
  orig();
  dirty = true;
});
onSwitch(enable);
enable(true);
