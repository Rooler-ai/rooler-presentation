"use client"

import { Ripple } from "@/shared/ui/components/magicui/ripple"
import { cn } from "@/shared/lib/cn"

type RoolerLoaderProps = {
  className?: string
  /** Подпись под логотипом (например «Переход…» на странице логина). */
  caption?: string
}

export const RoolerLoader = ({ className, caption }: RoolerLoaderProps) => {
  return (
    <div
      className={cn(
        "relative flex min-h-svh w-full flex-col items-center justify-center overflow-hidden bg-background",
        className,
      )}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={caption ?? "Загрузка"}
    >
      <p className="z-10 whitespace-pre-wrap text-center text-5xl font-medium tracking-tighter text-muted-foreground">
        Rooler
      </p>
      {caption ? (
        <p className="z-10 mt-4 text-sm text-muted-foreground">{caption}</p>
      ) : null}
      <Ripple />
    </div>
  )
}
