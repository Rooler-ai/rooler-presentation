"use client";

import { createSegmentError } from "@/shared/ui/error-boundary";

/** `/safety/violations` fails inside the Safety chrome — the tab row stays up. */
export default createSegmentError("safety-violations");
