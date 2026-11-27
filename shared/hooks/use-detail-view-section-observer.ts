"use client";

import * as React from "react";

type UseDetailViewSectionObserverParams = {
  sectionIds: readonly string[];
  onActiveSectionId: (id: string) => void;
  /**
   * Пока `Date.now() < ref.current`, не обновляем активную секцию по скроллу
   * (после клика Quick Navigation + smooth scroll).
   */
  suppressSpyUntilRef?: React.MutableRefObject<number>;
};

const ACTIVATION_OFFSET_PX = 28;

const findVerticalScrollRoot = (start: HTMLElement | null): Element | null => {
  if (start == null || typeof document === "undefined") return null;
  let el: HTMLElement | null = start.parentElement;
  while (el && el !== document.documentElement) {
    const { overflowY } = window.getComputedStyle(el);
    if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") {
      return el;
    }
    el = el.parentElement;
  }
  return null;
};

type ScrollMetrics = {
  /** Верх scroll-root в координатах вьюпорта (0 для window). */
  containerTop: number;
  clientHeight: number;
  scrollTop: number;
  scrollHeight: number;
};

const getScrollMetrics = (scrollRoot: Element | null): ScrollMetrics => {
  if (scrollRoot instanceof HTMLElement) {
    return {
      containerTop: scrollRoot.getBoundingClientRect().top,
      clientHeight: scrollRoot.clientHeight,
      scrollTop: scrollRoot.scrollTop,
      scrollHeight: scrollRoot.scrollHeight,
    };
  }
  const doc = document.documentElement;
  return {
    containerTop: 0,
    clientHeight: window.innerHeight,
    scrollTop: window.scrollY,
    scrollHeight: doc.scrollHeight,
  };
};

/**
 * Активная секция = последняя в порядке DOM, у которой верх уже не ниже «линии чтения»
 * внутри scroll-root. Линия обычно стоит у верха (`containerTop + offset`), но в финальной
 * зоне скролла плавно опускается вниз по вьюпорту: нижние секции нельзя доскроллить к верху
 * (под ними непрокручиваемый хвост ~в экран), поэтому линия «проезжает» по их верхам, давая
 * корректную подсветку каждой хвостовой секции вплоть до последней.
 */
const pickActiveSectionId = (ids: string[], scrollRoot: Element | null): string | null => {
  if (ids.length === 0) return null;

  const { containerTop, clientHeight, scrollTop, scrollHeight } = getScrollMetrics(scrollRoot);

  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  // На сколько линия может опуститься (от offset до низа вьюпорта).
  const lineTravel = Math.max(0, clientHeight - ACTIVATION_OFFSET_PX);
  // Зона спуска = последние `descent` px прокрутки (но не больше, чем есть прокрутки).
  const descent = Math.min(maxScroll, lineTravel);

  let extra = 0;
  if (descent > 0) {
    const intoZone = scrollTop - (maxScroll - descent);
    const t = Math.min(1, Math.max(0, intoZone / descent));
    extra = t * lineTravel;
  }

  const lineY = containerTop + ACTIVATION_OFFSET_PX + extra;

  let active = ids[0]!;
  for (const id of ids) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.getBoundingClientRect().top <= lineY) active = id;
  }
  return active;
};

/**
 * Scroll-spy для detail-панелей: подсветка секции по скроллу внутри sheet/drawer.
 */
export const useDetailViewSectionObserver = ({
  sectionIds,
  onActiveSectionId,
  suppressSpyUntilRef,
}: UseDetailViewSectionObserverParams) => {
  const onActiveRef = React.useRef(onActiveSectionId);
  React.useLayoutEffect(() => {
    onActiveRef.current = onActiveSectionId;
  });

  const suppressSpyUntilRefRef = React.useRef(suppressSpyUntilRef);
  React.useLayoutEffect(() => {
    suppressSpyUntilRefRef.current = suppressSpyUntilRef;
  });

  const sectionIdsKey = React.useMemo(() => [...sectionIds].join("\u0001"), [sectionIds]);

  React.useEffect(() => {
    const ids = sectionIdsKey.length ? sectionIdsKey.split("\u0001") : [];
    if (ids.length === 0) return;

    const first = document.getElementById(ids[0] ?? "");
    const scrollRoot = findVerticalScrollRoot(first);

    let lastEmitted: string | null = null;
    let rafId = 0;

    const run = () => {
      const suppress = suppressSpyUntilRefRef.current;
      if (suppress && Date.now() < suppress.current) {
        return;
      }

      const next = pickActiveSectionId(ids, scrollRoot);
      if (!next || next === lastEmitted) return;
      lastEmitted = next;
      onActiveRef.current(next);
    };

    const schedule = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        run();
      });
    };

    const scrollTarget: Element | Window = scrollRoot ?? window;
    scrollTarget.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    schedule();
    const t = window.setTimeout(schedule, 120);

    return () => {
      window.clearTimeout(t);
      scrollTarget.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [sectionIdsKey]);
};
