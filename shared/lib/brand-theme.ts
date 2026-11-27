/**
 * The brand colour the app is painted in, picked under Settings › Appearance and
 * remembered per browser. It is a second axis beside light / dark (next-themes):
 * `blue` is the house palette in `globals.css` (`:root` / `.dark`); any other
 * value is set as `data-brand="<value>"` on `<html>` and its tokens override
 * `--primary` and friends there (see the "Brand themes" block in globals.css).
 */
export const BRAND_THEMES = [
  { value: "blue", label: "Blue" },
  { value: "lime", label: "Lime" },
] as const;

export type BrandTheme = (typeof BRAND_THEMES)[number]["value"];

export const DEFAULT_BRAND_THEME: BrandTheme = "blue";

export const BRAND_THEME_STORAGE_KEY = "rooler:brand-theme";

export const isBrandTheme = (value: unknown): value is BrandTheme =>
  BRAND_THEMES.some((theme) => theme.value === value);

export const parseBrandTheme = (raw: string | null | undefined): BrandTheme =>
  isBrandTheme(raw) ? raw : DEFAULT_BRAND_THEME;

/** Puts the theme on `<html>` — the default one clears the attribute. */
export const applyBrandTheme = (theme: BrandTheme, root: HTMLElement): void => {
  if (theme === DEFAULT_BRAND_THEME) delete root.dataset.brand;
  else root.dataset.brand = theme;
};

/**
 * Inline, before the first paint (root layout `<head>`): the saved theme lands on
 * `<html>` before anything is drawn, so a lime browser never flashes blue.
 */
export const brandThemeScript = `(function(){try{var v=localStorage.getItem(${JSON.stringify(
  BRAND_THEME_STORAGE_KEY,
)});if(${JSON.stringify(
  BRAND_THEMES.map((theme) => theme.value).filter((value) => value !== DEFAULT_BRAND_THEME),
)}.indexOf(v)>=0)document.documentElement.dataset.brand=v;}catch(e){}})();`;
