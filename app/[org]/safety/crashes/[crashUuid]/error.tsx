"use client";

import { createSegmentError } from "@/shared/ui/error-boundary";

/** The crash page fails on its own; the sidebar and shell stay up. */
export default createSegmentError("safety-crash");
