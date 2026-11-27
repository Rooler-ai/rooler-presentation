"use client";

import { createSegmentError } from "@/shared/ui/error-boundary";

/** The Compliance board fails inside the Safety shell — the tab row stays up. */
export default createSegmentError("safety-compliance");
