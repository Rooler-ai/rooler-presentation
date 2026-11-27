/**
 * May this viewer release / block on a verdict? The owner of the mailbox needs
 * `personal_integration:update`; anyone else needs `mail_security:manage` — a
 * `mail_security:read`-only admin sees every member's verdict in the log but
 * gets a 403 acting on one that is not theirs. "Theirs" = the verdict's
 * `connection_uuid` is one of the viewer's own email connections.
 */
export function canActOnVerdict({
  connectionUuid,
  ownConnectionUuids,
  canUpdateOwn,
  canManage,
}: {
  connectionUuid: string | null | undefined;
  ownConnectionUuids: ReadonlySet<string>;
  canUpdateOwn: boolean;
  canManage: boolean;
}): boolean {
  if (canManage) return true;
  return canUpdateOwn && Boolean(connectionUuid) && ownConnectionUuids.has(connectionUuid!);
}
