/**
 * Follow mode: decides when the reader should scroll to keep the spoken word in view.
 *
 * The reader only moves when the word leaves a calm band in the middle of the view,
 * so the text does not jitter on every word. When it moves, the word lands just
 * above the middle, so the line being read stays near the centre of the view.
 */

/** Top edge of the calm band, as a share of the reader's height. */
export const FOLLOW_BAND_TOP = 0.3;
/** Bottom edge of the calm band, as a share of the reader's height. */
export const FOLLOW_BAND_BOTTOM = 0.6;
/** Where the word lands after a follow scroll, as a share of the reader's height. */
export const FOLLOW_ANCHOR = 0.42;

export interface FollowGeometry {
  /** Visible height of the reader. */
  viewHeight: number;
  /** Current scroll position of the reader. */
  scrollTop: number;
  /** Total scrollable height of the reader's content. */
  scrollHeight: number;
  /** Top of the word, measured from the top of the reader's content. */
  targetTop: number;
  /** Height of the word's line box. */
  targetHeight: number;
}

/**
 * Returns the scroll position the reader should move to, or null when the word is
 * already comfortably in view.
 */
export function followScrollTarget(g: FollowGeometry): number | null {
  if (g.viewHeight <= 0) return null;
  const topInView = g.targetTop - g.scrollTop;
  const bottomInView = topInView + g.targetHeight;
  const bandTop = g.viewHeight * FOLLOW_BAND_TOP;
  const bandBottom = g.viewHeight * FOLLOW_BAND_BOTTOM;
  if (topInView >= bandTop && bottomInView <= bandBottom) return null;

  const maxScroll = Math.max(0, g.scrollHeight - g.viewHeight);
  const wanted = g.targetTop - g.viewHeight * FOLLOW_ANCHOR;
  const next = Math.round(Math.min(maxScroll, Math.max(0, wanted)));
  // Already as close as the content allows, for example at the very end of a text.
  if (Math.abs(next - g.scrollTop) < 2) return null;
  return next;
}

/** Keys that scroll a focused reader, so pressing them counts as reading on your own. */
export const MANUAL_SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
]);
