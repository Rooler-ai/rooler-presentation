import { showErrorToast, showSuccessToast } from "./toast-helpers";

/**
 * Copy arbitrary text to the clipboard and toast the outcome.
 *
 * Lives in `shared/ui` next to the toast helpers it uses: `features/loads` and
 * `features/accounting/ap` each grew their own identical copy because a feature
 * can't import from another feature, and the third caller (fuel purchases) was
 * the point to stop duplicating it.
 *
 * `title` names the thing, not the action — it renders as `"<title> copied"`.
 */
export async function copyToClipboardWithToast(text: string, title: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showSuccessToast(`${title} copied`);
  } catch {
    showErrorToast("Could not copy to clipboard");
  }
}
