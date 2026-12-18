/**
 * 36px custom title bar (PLAN section 7). The whole strip is a drag region; Windows
 * draws minimise / maximise / close on the right through titleBarOverlay, so this
 * component stops at the overlay's edge (titlebar-area-width).
 */
export function TitleBar() {
  return (
    <div
      className="drag-region relative z-[1] flex h-9 shrink-0 items-center border-b border-bd/50 px-3 text-xs text-mt select-none"
      style={{ width: 'env(titlebar-area-width, 100%)' }}
    >
      TaskTracker
    </div>
  )
}
