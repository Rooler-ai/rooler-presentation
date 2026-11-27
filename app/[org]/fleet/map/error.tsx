"use client";

import { createSegmentError } from "@/shared/ui/error-boundary";

/** `/map` fails inside the tenant shell — the sidebar and topbar stay up. */
export default createSegmentError("map");
