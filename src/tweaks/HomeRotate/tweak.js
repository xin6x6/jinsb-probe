// Rotate the contents of square slots. Keep the window, list geometry and
// SpringBoard's app transition policies under system control.
const device = cls("UIDevice").currentDevice();
const identity = [1, 0, 0, 1, 0, 0];
const turns = {3: [0, 1, -1, 0, 0, 0], 4: [0, -1, 1, 0, 0, 0]};
const listType = cls("SBIconListView");
const dockType = cls("SBDockIconListView");
let changed = [];
let direction = 0;
let dirty = true;
let stop = null;
let observing = false;

function equalMatrix(value, expected) {
  return value && value.length === 6 &&
    expected.every((n, i) => Math.abs(value[i] - n) < 0.00001);
}

function restore() {
  for (const entry of changed) {
    try {
      // Leave an in-progress launch, drag or other tweak's transform alone.
      if (equalMatrix(entry.icon.transform(), entry.turn)) {
        entry.icon.setTransform_(identity);
      }
    } catch (error) {
      log("HomeRotate restore", String(error));
    }
  }
  changed = [];
  direction = 0;
}

function rotateIcons(next, root) {
  restore();
  const rotation = turns[next];
  if (!rotation) return;
  let dockCount = 0;
  let skipped = 0;
  for (const icon of views("SBIconView")) {
    const list = icon.superview();
    if (!list || !list.isKindOfClass_(listType)) continue;
    const dock = list.isKindOfClass_(dockType);
    if (!dock && !list.isDescendantOfView_(root)) continue;
    const bounds = icon.bounds();
    // A rectangular widget would spill into its neighbours after a quarter turn.
    const scale = Math.min(bounds[2], bounds[3]) / Math.max(bounds[2], bounds[3]);
    if (!Number.isFinite(scale) || scale < 0.72 ||
        !equalMatrix(icon.transform(), identity)) {
      skipped++;
      continue;
    }
    // Fit labels within the original slot without changing its center.
    const turn = rotation.map(value => value * scale);
    icon.setTransform_(turn);
    changed.push({icon, turn});
    if (dock) dockCount++;
  }
  direction = next;
  log("HomeRotate 0.4 direction", next, "icons", changed.length - dockCount,
      "dock", dockCount, "skipped", skipped);
}

function update() {
  try {
    const raw = Number(device.orientation());
    // Retain the last stable direction while the phone lies flat.
    let next = raw === 1 || raw === 2 ? 0 : (turns[raw] ? raw : direction);
    if (next && cls("SBIconController").sharedInstance().iconManager().isEditing()) next = 0;
    if (next === direction && !dirty) return;
    dirty = false;
    if (!next) {
      restore();
      return;
    }
    const root = views("SBRootFolderView")[0];
    if (!root || !root.window()) {
      restore();
      return;
    }
    const bounds = root.bounds();
    if (bounds[2] >= bounds[3]) {
      restore();
      return;
    }
    rotateIcons(next, root);
  } catch (error) {
    log("HomeRotate stopped", String(error));
    enable(false);
  }
}

function enable(on) {
  if (stop) stop();
  stop = null;
  restore();
  if (observing) {
    device.endGeneratingDeviceOrientationNotifications();
    observing = false;
  }
  if (!on) return;
  device.beginGeneratingDeviceOrientationNotifications();
  observing = true;
  dirty = true;
  stop = every(0.4, update);
  update();
}

// Coalesce new icons and page changes outside the layout call.
hook("SBIconListView", "didAddIconView:", (self, orig) => {
  orig();
  dirty = true;
});
hook("SpringBoard", "frontDisplayDidChange:", (self, orig) => {
  orig();
  dirty = true;
});
onSwitch(enable);
enable(true);
