"use client";

import { createSegmentError } from "@/shared/ui/error-boundary";

/** `/safety/sms-outlook` fails inside the Safety chrome — the tab row stays up. */
export default createSegmentError("safety-sms-outlook");
