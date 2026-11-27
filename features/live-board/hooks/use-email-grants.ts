"use client";

/**
 * Connected email accounts, re-exported so `features/live-board` names its own
 * dependency. The list itself belongs to `entities/email`.
 */
export { useEmailGrants, type EmailGrant } from "@/entities/email";
