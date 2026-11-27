/**
 * Compiled JSX drops whitespace that contains a line break between two tags — the
 * indentation of source layout. `react-jsx-parser` keeps it as text nodes, and inside
 * `<table>`, `<thead>`, `<tbody>`, `<tr>` or `<tfoot>` React rejects text ("whitespace
 * text nodes cannot be a child of <table>… will cause a hydration error"). Agent-generated
 * views (`render_ui`) are written indented, so every table in one tripped it.
 *
 * Removing exactly what a compiler removes keeps the markup's meaning: whitespace on one
 * line (`<b>a</b> <i>b</i>`) stays, as it would in compiled JSX.
 */
export function stripJsxLayoutWhitespace(jsx: string): string {
  return jsx.replace(/>[ \t]*\r?\n\s*</g, "><");
}
