/**
 * Общие UI-примитивы для entity detail (layout, заголовки секций, сетка полей).
 */
export { DetailViewLayout, type DetailViewLayoutProps } from "./detail-view-layout";
export { DetailSectionHeading, type DetailSectionHeadingProps } from "./detail-section-heading";
export {
  DetailPageSection,
  detailTableMaxHeightPx,
  type DetailPageSectionProps,
} from "./detail-page-section";
export { DetailNavVisibilityProvider, useDetailNavVisible } from "./detail-nav-visibility-context";
