"use client";

import { useMemo } from "react";

import { useEmailAttributesList, type EmailAttribute } from "@/entities/email";

/** The tracked email threads attached to one load. */
export function useEmailAttributesForLoad(loadUuid: string): EmailAttribute[] {
  const attributes = useEmailAttributesList();
  return useMemo(
    () => attributes.filter((attr) => attr.load?.uuid === loadUuid),
    [attributes, loadUuid],
  );
}
