"use client";

import { useEffect, useState } from "react";

export function useCurrentTimeIndicator(
  currentDate: Date,
  view: "day" | "week",
) {
  const [currentTimePosition, setCurrentTimePosition] = useState<number>(0);
  const [currentTimeVisible, setCurrentTimeVisible] = useState<boolean>(false);

  useEffect(() => {
    // Driver-based layout doesn't use time indicators
    // Simply set to not visible
    setCurrentTimeVisible(false);
    setCurrentTimePosition(0);
  }, [currentDate, view]);

  return { currentTimePosition, currentTimeVisible };
}
