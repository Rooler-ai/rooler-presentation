/**
 * The driver detail page's tab query param, and the tab a contract mention
 * deep-links to — the app has no contract detail page of its own, so the
 * driver's HR tab IS the contract view (BAC-385).
 *
 * Shared, not feature-local: `useEntityDetailUrlOpeners` builds the link and
 * `features/drivers` reads it, and shared may not import a feature.
 */
export const DRIVER_DETAIL_TAB_PARAM = "tab";

/** `?tab=` value that opens the driver page's HR tab, where the contract card lives. */
export const DRIVER_DETAIL_HR_TAB = "hr";
