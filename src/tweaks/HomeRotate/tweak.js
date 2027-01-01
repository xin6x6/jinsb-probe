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
let pendingLists = [];
let queued = false;
let inApp = false;
let lastDirection = 0;
let folderQueued = false;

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
  restoreActions(old.folder);
  pendingLists = [];
  for (const page of old.pages) restoreActions(page.undo);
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

// Page views are recycled during swipes. Reserve the model's slots even
// while some views are offscreen, so their neighbours keep the same rank.
function orderedSlots(list, items) {
  try {
    const icons = list.model().icons();
    if (!Array.isArray(icons) || icons.length < items.length || icons.length > 24) return items;
    const slots = icons.map(() => ({w: 1, h: 1}));
    for (const item of items) {
      const icon = item.view.icon();
      const index = icons.findIndex(candidate => candidate && candidate.isEqual_(icon));
      if (index < 0 || slots[index].view) return items;
      slots[index] = item;
    }
    return slots;
  } catch (error) {
    return items;
  }
}

function placeList(list, dock, undo) {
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
  const rows = Math.max(4, pack(orderedSlots(list, items), columns));
  const inset = dock ? 12 : 48;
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
    undo.push(() => {
      if (matches(view.transform(), fit)) view.setTransform_(identity);
    });
    view.setTransform_(fit);
  }
}

function homeList(list, root) {
  if (!list.isDescendantOfView_(root)) return false;
  if (list.isKindOfClass_(cls("SBDockIconListView"))) return true;
  // A four-column library group is not a Home Screen page.
  if (list.bounds()[2] < root.bounds()[2] * 0.65) return false;
  if (list.call("respondsToSelector:", "iconLocation")) {
    const location = String(list.iconLocation());
    if (location && location !== "null" && location !== "undefined") {
      return location === "SBIconLocationRoot" || location === "SBIconLocationRootWithWidgets";
    }
  }
  return Number(list.iconColumnsForCurrentOrientation()) === 4 &&
    Number(list.iconRowsForCurrentOrientation()) >= 5;
}

// A folder can be presented in a sibling of the rotated root. Rotate only
// the outer folder, leaving its grid, title and paging controls together.
function updateFolder() {
  const {root, direction, folder} = session;
  if (session.openFolder) {
    const current = session.openFolder;
    if (current.window() && !current.isHidden()) {
      if (matches(current.transform(), identity)) current.setTransform_(session.folderFit);
      return;
    }
    restoreActions(folder);
    session.openFolder = null;
  }
  if (!cls("SBFolderView")) return;
  for (const view of views("SBFolderView")) {
    if (view.isKindOfClass_(cls("SBRootFolderView")) || view.isDescendantOfView_(root)) continue;
    if (!view.window() || view.isHidden() || !matches(view.transform(), identity)) continue;
    if (!/FloatyFolder|FloatingFolder|^SBFolderView$/.test(String(view.class()))) continue;
    const bounds = view.bounds();
    const size = root.bounds();
    const scale = Math.min(0.78, (size[3] - 56) / bounds[2], (size[2] - 48) / bounds[3]);
    if (!(scale > 0)) continue;
    const fit = turns[direction].map(n => n * scale);
    session.openFolder = view;
    session.folderFit = fit;
    folder.push(() => {
      if (matches(view.transform(), fit)) view.setTransform_(identity);
    });
    view.setTransform_(fit);
    log("HomeRotate folder", String(view.class()), JSON.stringify(bounds));
    break;
  }
}

function layoutPages() {
  const {root, pages} = session;
  const lists = pendingLists.length ? pendingLists : views("SBIconListView");
  pendingLists = [];
  for (const list of lists) {
    if (!homeList(list, root)) continue;
    let page = pages.find(entry => entry.list.isEqual_(list));
    if (!page) {
      page = {list, undo: []};
      pages.push(page);
    }
    restoreActions(page.undo);
    const dock = list.isKindOfClass_(cls("SBDockIconListView"));
    placeList(list, dock, page.undo);
    log("HomeRotate 0.7", dock ? "dock" : "page", page.undo.length, JSON.stringify(list.bounds()));
  }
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
  const label = views("STUIStatusBarStringView")[0];
  if (label) {
    const names = [];
    for (let v = label; v && names.length < 12; v = v.superview()) names.push(String(v.class()));
    log("HomeRotate bar hierarchy", names.join(" / "));
  }
}

function landscape(direction) {
  const root = manager.rootFolderController().rootFolderView();
  if (!root || !root.window() || !matches(root.transform(), identity)) return;
  const bounds = root.bounds();
  const width = bounds[2], height = bounds[3];
  if (!(height > width && width > 300)) return;
  const edge = Number(root.dockEdge());
  const turn = turns[direction];
  session = {root, direction, pages: [], undo: [], folder: []};
  session.undo.push(() => {
    root.setTransform_(identity);
    root.setBounds_(bounds);
    relayout(root, edge);
  });
  root.setBounds_([0, 0, height, width]);
  root.setTransform_(turn);
  relayout(root, 8);
  session.ready = true;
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
    // Face-up and unknown readings are common during app transitions.
    if (raw === 1 || raw === 2) lastDirection = 0;
    if (turns[raw]) lastDirection = raw;
    const next = lastDirection;
    if (inApp || !next || lock.isUILocked() || manager.isEditing()) {
      if (session) log("HomeRotate leave", raw, "app", inApp, "lock", lock.isUILocked(), "edit", manager.isEditing());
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
    } else if (pendingLists.length) layoutPages();
    if (session) {
      try { updateFolder(); }
      catch (error) { log("HomeRotate folder unavailable", String(error)); }
    }
  } catch (error) {
    log("HomeRotate 0.7 stopped", String(error));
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
  lastDirection = 0;
  if (!on) return;
  if (app.call("respondsToSelector:", "_accessibilityFrontMostApplication")) {
    inApp = !!app.call("_accessibilityFrontMostApplication");
  }
  device.beginGeneratingDeviceOrientationNotifications();
  stop = every(0.2, update);
}

hook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {
  try {
    const bundle = display && display.call("respondsToSelector:", "bundleIdentifier")
      ? display.bundleIdentifier() : null;
    inApp = !!bundle && String(bundle) !== "com.apple.springboard";
  } catch (error) {
    inApp = true;
    log("HomeRotate foreground", String(error));
  }
  if (inApp) restore();
  pending = inApp ? 0 : lastDirection;
  orig();
  log("HomeRotate foreground app", inApp, "last direction", lastDirection);
  if (!inApp && stop) after(0.05, () => { if (stop && !inApp) update(); });
});
function schedulePage(self) {
  if (!session || !session.ready) return;
  try {
    if (!homeList(self, session.root) || pendingLists.some(list => list.isEqual_(self))) return;
  } catch (error) {
    log("HomeRotate list", String(error));
    return;
  }
  pendingLists.push(self);
  if (queued) return;
  queued = true;
  after(0.016, () => {
    queued = false;
    if (session && pendingLists.length) update();
  });
}

// SpringBoard can reset positions on a swipe without adding any icons.
for (const selector of ["didAddIconView:", "layoutIconsNow"]) {
  hook("SBIconListView", selector, (self, orig) => {
    orig();
    schedulePage(self);
  });
}
// Catch the presentation before the next orientation poll.
if (cls("SBFloatyFolderView")) {
  hook("SBFloatyFolderView", "didMoveToWindow", (self, orig) => {
    orig();
    if (!session || folderQueued) return;
    folderQueued = true;
    after(0.01, () => {
      folderQueued = false;
      if (!session || inApp) return;
      try { updateFolder(); }
      catch (error) { log("HomeRotate folder presentation", String(error)); }
    });
  });
}
onSwitch(enable);
enable(true);
