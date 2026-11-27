"use client";

import { Wifi, WifiOff } from "lucide-react";

import { cn } from "@/shared/lib/cn";

const GATEWAY: Record<string, { label: string; color: string; online: boolean }> = {
  connected: { label: "Connected", color: "#059669", online: true },
  disconnected: { label: "Disconnected", color: "#94a3b8", online: false },
};

/** Small "● Connected/Disconnected" badge — reusable in lists/boards/headers. */
export function GatewayStatusBadge({
  status,
  className,
}: {
  status?: string | null;
  className?: string;
}) {
  const info = status ? GATEWAY[status] : undefined;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", className)}>
      {info?.online ? (
        <Wifi className="h-3.5 w-3.5" style={{ color: info.color }} />
      ) : (
        <WifiOff className="h-3.5 w-3.5 text-muted-foreground" />
      )}
      <span style={info ? { color: info.color } : undefined}>{info?.label ?? "No gateway"}</span>
    </span>
  );
}
