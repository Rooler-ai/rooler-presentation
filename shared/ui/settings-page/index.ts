/**
 * Building blocks of a settings area — the frame (`SettingsShell`: header, rail,
 * content pane; Administration and Account settings) and of an Administration settings page (first consumer: HR settings ›
 * Hiring pipeline): page header, grey sections with hairline-divided rows, the
 * compact number box, the form-lock fieldset and the sticky Discard / Save bar.
 */
export {
  SettingsSection,
  SettingsSectionNotice,
  type SettingsSectionProps,
} from "./settings-section";
export { SettingRow, type SettingRowProps } from "./setting-row";
export { SettingsNumberInput, type SettingsNumberInputProps } from "./settings-number-input";
export {
  FormFieldset,
  SettingsFormLock,
  useSettingsFormLocked,
  type FormFieldsetProps,
} from "./form-fieldset";
export { SettingsSaveBar, type SettingsSaveBarProps } from "./settings-save-bar";
export { SettingsPageHeader, type SettingsPageHeaderProps } from "./settings-page-header";
export {
  SettingsPillInput,
  decimalOnly,
  digitsOnly,
  type SettingsPillInputProps,
} from "./settings-pill-input";
export {
  SettingsShell,
  SettingsRail,
  type SettingsShellProps,
  type SettingsRailProps,
} from "./settings-shell";
export { filterSettingsNav, type SettingsNavItem, type SettingsNavSection } from "./settings-nav";
