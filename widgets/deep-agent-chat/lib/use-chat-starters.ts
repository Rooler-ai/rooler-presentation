"use client";

import { useMemo } from "react";

import { useMe } from "@/entities/user";
import { usePermissions } from "@/shared/rbac";

import { pickChatStarters, type ChatStarter } from "./chat-starters";

/** The starter chips for the signed-in person in the active company (see `pickChatStarters`). */
export function useChatStarters(): ChatStarter[] {
  const { role } = useMe();
  const permissions = usePermissions();
  return useMemo(() => pickChatStarters(role, permissions), [role, permissions]);
}
