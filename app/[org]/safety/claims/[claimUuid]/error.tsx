"use client";

import { createSegmentError } from "@/shared/ui/error-boundary";

/** One claim fails inside the Safety shell — the tabs and the sidebar stay up. */
export default createSegmentError("safety-claim");
