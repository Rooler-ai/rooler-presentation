"use client";

import { createSegmentError } from "@/shared/ui/error-boundary";

/** The Routing page fails on its own — the tenant shell and the load page stay up. */
export default createSegmentError("load-routing");
