/**
 * The bend connecting the spine to a sub-item row.
 *
 * Drawn as an SVG arc rather than a CSS `border-bottom-left-radius`: a bordered box leaves a
 * short straight stub past the end of the curve (visible even when the radius equals the box
 * width), whereas the arc terminates exactly where it stops curving.
 *
 * 12×18 — 18px is half a 36px row, so the bend lands on the row's vertical centre.
 */
export const NavElbow = () => (
  <svg
    aria-hidden
    width="12"
    height="18"
    viewBox="0 0 12 18"
    fill="none"
    className="pointer-events-none absolute left-0 top-0 text-border"
  >
    <path d="M0.5 0 V6 A11.5 11.5 0 0 0 12 17.5" stroke="currentColor" />
  </svg>
);
