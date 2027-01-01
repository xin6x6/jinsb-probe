// Recovery release. A portrait-only grid can overlap the dock when the
// controller advertises landscape. Observe the grid without changing policy.
function reportGrid() {
  try {
    const root = views("SBRootFolderView")[0];
    if (!root) {
      log("HomeRotate 0.3 no root folder visible");
      return;
    }
    log("HomeRotate 0.3 root bounds", JSON.stringify(root.bounds()),
        "dock edge", Number(root.dockEdge()));
    const list = views("SBRootIconListView")[0];
    if (list) log("HomeRotate list bounds", JSON.stringify(list.bounds()));
  } catch (error) {
    log("HomeRotate 0.3 layout read", String(error));
  }
}

log("HomeRotate 0.3 system rotation policy");
onSwitch(enabled => { if (enabled) reportGrid(); });
reportGrid();
