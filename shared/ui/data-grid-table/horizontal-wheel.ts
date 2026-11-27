/** A line of wheel scrolling (`deltaMode` 1, e.g. Firefox's mouse wheel) in pixels. */
const LINE_PX = 16;

type WheelInput = Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode" | "shiftKey">;

/**
 * How far a wheel event moves a scroller, in pixels: sideways is `deltaX` (a
 * trackpad swipe, or Chrome's Shift + wheel) or Shift + a vertical wheel
 * (Firefox); up/down is `deltaY` unless Shift turned it sideways. Line and
 * page deltas are scaled to pixels.
 */
export function wheelDeltas(event: WheelInput, pageWidth: number): { x: number; y: number } {
  const unit = event.deltaMode === 1 ? LINE_PX : event.deltaMode === 2 ? pageWidth : 1;
  const shifted = event.deltaX === 0 && event.shiftKey;
  return {
    x: (shifted ? event.deltaY : event.deltaX) * unit,
    y: shifted ? 0 : event.deltaY * unit,
  };
}

/**
 * Sideways wheel and trackpad input for a scroller whose own horizontal
 * scrolling is off (`overflow-x: hidden` — the bar lives elsewhere, see
 * `DataGridTable`'s `externalHorizontalScrollbar`): the scroller moves by the
 * gesture itself. A nested element that scrolls sideways on its own (a pane
 * with its own days) keeps its gestures. Returns the unbind.
 */
export function forwardHorizontalWheel(scroller: HTMLElement): () => void {
  const onWheel = (event: WheelEvent) => {
    const { x, y } = wheelDeltas(event, scroller.clientWidth);
    if (x === 0) return; // a plain vertical wheel scrolls natively
    for (
      let el = event.target instanceof Element ? event.target : null;
      el && el !== scroller;
      el = el.parentElement
    ) {
      if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) {
        return;
      }
    }
    // Native handling can't move an `overflow-x: hidden` box sideways, and a
    // diagonal swipe's vertical half is applied here so it isn't lost.
    event.preventDefault();
    scroller.scrollLeft += x;
    if (y !== 0) scroller.scrollTop += y;
  };
  scroller.addEventListener("wheel", onWheel, { passive: false });
  return () => scroller.removeEventListener("wheel", onWheel);
}
