import type { ReactNode } from "react";

/**
 * Shared contract between the settlement detail page and each child-line section.
 * LOCKED — do not change the shape without coordinating both section owners, as
 * every section depends on it.
 */
export interface SettlementLineSectionProps {
  /** Parent driver-payroll-line (settlement) uuid. */
  dplUuid: string;
  /** Driver uuid (needed by the accessory-lines query). */
  driverUuid: string;
  /** Parent run uuid (needed by the accessory-lines query + invalidation). */
  payrollRunUuid: string;
  /**
   * Whether edits are allowed. True only while the settlement is `unsettled`
   * (and its run is still a draft). Sections must disable add/edit/delete when
   * this is false.
   */
  editable: boolean;
  /**
   * Title shown at the left of the table's toolbar. Set by the Summary tab,
   * where several sections stack and each needs its name; a section on its
   * own tab is named by the tab and leaves this out.
   */
  heading?: ReactNode;
  /**
   * Let the table take the height of its rows instead of capping it at ~420px
   * with a scroll of its own. Set by the Summary tab: four capped tables under
   * each other each swallow the wheel, and the page cannot be scrolled from
   * over them — there the page is the one thing that scrolls.
   */
  uncapped?: boolean;
}
