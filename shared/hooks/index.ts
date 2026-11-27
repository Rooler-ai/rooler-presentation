/**
 * Public API of the shared hooks slice. Import only from `@/shared/hooks`.
 *
 * Hooks here are app-wide, not bound to any feature. Feature-specific
 * hooks belong in `features/<feature>/hooks/`.
 */

export {
  useEntityDetailUrlOpeners,
  type EntityDetailUrlOpeners,
} from "./use-entity-detail-url-openers";
export { useDetailViewSectionObserver } from "./use-detail-view-section-observer";
export { useDragScroll } from "./use-drag-scroll";
export { useFlattenInfinitePages } from "./use-flatten-infinite-pages";
export { useBreadcrumbLabel } from "./use-breadcrumb-label";
export { useDebouncedValue } from "./use-debounced-value";
export { usePressOutside } from "./use-press-outside";
export { useRememberedValue, type RememberedValue } from "./use-remembered-value";
export { useMapboxContainerResize } from "./use-mapbox-container-resize";
export { useUrlParam, type UseUrlParamOptions } from "./use-url-param";
export {
  parseUrlDateRange,
  useUrlDateRange,
  type UrlDateRange,
  type UseUrlDateRangeOptions,
} from "./use-url-date-range";
export { useGeocodedAddress, type GeocodedPoint } from "./use-geocoded-address";
export { useReverseGeocodedAddress } from "./use-reverse-geocoded-address";
export { useTruckTelematics, useTrailerTelematics, useTruckUtilization } from "./use-telematics";
export { useTypewriter, type Typewriter, type UseTypewriterOptions } from "./use-typewriter";
export { useUploadFiles, type UploadFiles, type UseUploadFilesOptions } from "./use-upload-files";
export { useSyncedScrollPair } from "./use-synced-scroll-pair";
export { useSyncedScrollX } from "./use-synced-scroll-x";
export { useGeocodedAddresses } from "./use-geocoded-addresses";
export { useDrivingRoute } from "./use-driving-route";
export { useRecordTab, RECORD_TAB_PARAM } from "./use-record-tab";
export { useElementWidth } from "./use-element-width";
