"use client";

import { useRef, type ComponentProps, type ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";

/** The evidence uploads take PDFs and images (design §2). */
export const EVIDENCE_ACCEPT = "application/pdf,image/*";

/**
 * A button that opens the file picker and hands back one file. The input is
 * cleared after each pick so the same file can be chosen again.
 */
export function FileButton({
  onFile,
  accept = EVIDENCE_ACCEPT,
  children,
  ...buttonProps
}: {
  onFile: (file: File) => void;
  accept?: string;
  children: ReactNode;
} & Omit<ComponentProps<typeof Button>, "onClick" | "type" | "children">) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <Button type="button" {...buttonProps} onClick={() => inputRef.current?.click()}>
        {children}
      </Button>
    </>
  );
}
