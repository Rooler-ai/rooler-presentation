#!/usr/bin/env node
/**
 * After editing a layout's source .html, regenerate its *.styles.ts:
 *   node scope-layout-styles-from-html.mjs
 *
 * Scopes EVERY top-level rule under the layout's own class — not just
 * :root/[data-theme]/body — because these HTML sources are the actual
 * print templates (mirrored from the backend's jinja_templates/acc/), whose
 * CSS is bare element/class selectors (`table { border-collapse: collapse }`,
 * `.muted { ... }`) that would otherwise leak unscoped into the whole app
 * for as long as one of these previews is mounted.
 *
 * `@page { size: …; margin: … }` is dropped entirely — it has no effect
 * outside an actual print/PDF context. Each *-layout-preview.tsx reproduces
 * the page's own size/margin as an explicit wrapper style instead.
 *
 * `@media` blocks are recursed into (each inner selector scoped, the
 * `@media` wrapper left as-is); any other at-rule (`@font-face`,
 * `@keyframes`, …) is passed through unscoped as-is — none of the current
 * sources use one, but scoping one of those would corrupt it.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Selectors that mean "the layout's own root", not a descendant of it. */
const SELF_SELECTORS = new Set(["body", ":root"]);

/** Split a <style> block's content into top-level `{selector, body}` rules. */
const splitTopLevelRules = (css) => {
  const rules = [];
  let i = 0;
  const n = css.length;
  while (i < n) {
    while (i < n && /\s/.test(css[i])) i++;
    if (i >= n) break;
    const start = i;
    let depth = 0;
    while (i < n) {
      const ch = css[i];
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          i++;
          break;
        }
      }
      i++;
    }
    const block = css.slice(start, i);
    const braceIdx = block.indexOf("{");
    if (braceIdx === -1) break;
    rules.push({
      selector: block.slice(0, braceIdx).trim(),
      body: block.slice(braceIdx + 1, block.lastIndexOf("}")),
    });
  }
  return rules;
};

const scopeSelector = (selector, cls) => {
  const trimmed = selector.trim();
  if (SELF_SELECTORS.has(trimmed)) return `.${cls}`;
  if (trimmed.startsWith("[data-theme=")) return `.${cls}${trimmed}`;
  return `.${cls} ${trimmed}`;
};

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** At-rules whose body is itself a list of rules (needs recursing into, not selector-prefixing). */
const scopeBlock = (css, cls) => {
  const out = [];
  for (const { selector, body } of splitTopLevelRules(css)) {
    if (/^@page\b/i.test(selector)) continue;
    if (/^@media\b/i.test(selector)) {
      out.push(`${selector} {\n${scopeBlock(body, cls)}\n}`);
      continue;
    }
    if (selector.startsWith("@")) {
      // Unhandled at-rule (@font-face, @keyframes, …) — passed through
      // unscoped as-is; none of the current sources use one.
      out.push(`${selector} {${body}}`);
      continue;
    }
    const scopedSelector = selector
      .split(",")
      .map((s) => scopeSelector(s, cls))
      .join(",\n");
    out.push(`${scopedSelector} {${body}}`);
  }
  return out.join("\n");
};

const scopeCss = (css, cls) => scopeBlock(stripComments(css), cls);

const extractStyle = (filename) => {
  const html = fs.readFileSync(path.join(__dirname, filename), "utf8");
  const m = html.match(/<style>\s*([\s\S]*?)<\/style>/);
  if (!m) throw new Error(`No <style> in ${filename}`);
  return m[1];
};

const configs = [
  {
    file: "invoice_1.html",
    cls: "invoice-1-layout-scope",
    out: "invoice-1-layout-preview.styles.ts",
    exportName: "INVOICE_1_LAYOUT_STYLES",
  },
  {
    file: "invoice_2.html",
    cls: "invoice-2-layout-scope",
    out: "invoice-2-layout-preview.styles.ts",
    exportName: "INVOICE_2_LAYOUT_STYLES",
  },
  {
    file: "invoice_3.html",
    cls: "invoice-3-layout-scope",
    out: "invoice-3-layout-preview.styles.ts",
    exportName: "INVOICE_3_LAYOUT_STYLES",
  },
  {
    file: "statement_1.html",
    cls: "statement-1-layout-scope",
    out: "statement-1-layout-preview.styles.ts",
    exportName: "STATEMENT_1_LAYOUT_STYLES",
  },
  {
    file: "statement_2.html",
    cls: "statement-2-layout-scope",
    out: "statement-2-layout-preview.styles.ts",
    exportName: "STATEMENT_2_LAYOUT_STYLES",
  },
  {
    file: "statement_3.html",
    cls: "statement-3-layout-scope",
    out: "statement-3-layout-preview.styles.ts",
    exportName: "STATEMENT_3_LAYOUT_STYLES",
  },
  {
    file: "bill_1.html",
    cls: "bill-1-layout-scope",
    out: "bill-1-layout-preview.styles.ts",
    exportName: "BILL_1_LAYOUT_STYLES",
  },
  {
    file: "bill_2.html",
    cls: "bill-2-layout-scope",
    out: "bill-2-layout-preview.styles.ts",
    exportName: "BILL_2_LAYOUT_STYLES",
  },
  {
    file: "bill_3.html",
    cls: "bill-3-layout-scope",
    out: "bill-3-layout-preview.styles.ts",
    exportName: "BILL_3_LAYOUT_STYLES",
  },
];

for (const c of configs) {
  const raw = extractStyle(c.file);
  const scoped = scopeCss(raw, c.cls);
  const header = `/**\n * Generated from ${c.file} — run: node scope-layout-styles-from-html.mjs\n */\n`;
  fs.writeFileSync(
    path.join(__dirname, c.out),
    header + `export const ${c.exportName} = ${JSON.stringify(scoped)};\n`,
  );
  // eslint-disable-next-line no-console
  console.log("wrote", c.out);
}
