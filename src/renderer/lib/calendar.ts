/** Layout maths for the History calendar (PLAN 7.3). */

export const DOT_W = 12
export const DOT_GAP = 4
/** Room kept for the "+N" label, in dot slots. */
const MORE_SLOTS = 2

/**
 * How many task dots fit in a cell row `width` px wide, and how many are left
 * for "+N". Width 0 (not measured yet) shows every dot.
 */
export function fitDots(count: number, width: number): { dots: number; more: number } {
  if (width <= 0) return { dots: count, more: 0 }
  const fit = Math.floor((width + DOT_GAP) / (DOT_W + DOT_GAP))
  if (count <= fit) return { dots: count, more: 0 }
  const dots = Math.max(0, fit - MORE_SLOTS)
  return { dots, more: count - dots }
}

export interface Placement {
  /** Which side of the cell the popover opens on. */
  side: 'left' | 'right'
  /** Align with the cell's top, or (last two rows) its bottom. */
  anchor: 'top' | 'bottom'
}

/** Mon–Wed open to the right, Thu–Sun to the left; the last two rows anchor to the bottom. */
export function popoverPlacement(column: number, row: number, rowCount: number): Placement {
  return {
    side: column <= 2 ? 'right' : 'left',
    anchor: row >= rowCount - 2 ? 'bottom' : 'top'
  }
}
