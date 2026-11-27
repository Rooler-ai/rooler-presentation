"use client"

import Image from "next/image"
import { Button } from "@/shared/ui/components/button"

interface TelegramSorryProps {
  onClose: () => void
}

export default function TelegramSorry({ onClose }: TelegramSorryProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full p-6 space-y-6">
      {/* Sorry SVG */}
      <div className="flex flex-col items-center space-y-4">
        <Image 
          src="/svg/sorry.svg" 
          alt="Sorry" 
          width={120} 
          height={120}
          className="object-contain dark:invert dark:brightness-0 dark:filter"
        />
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Terms Required</h2>
          <p className="text-muted-foreground text-sm max-w-xs">
            You need to accept the Telegram terms and conditions to use this feature.
          </p>
        </div>
      </div>

      {/* Action Button */}
      <div className="space-y-3">
        <Button onClick={onClose} className="w-full min-w-32">
          Close
        </Button>
        <p className="text-xs text-muted-foreground text-center">
          You can try again later by clicking the Telegram icon
        </p>
      </div>
    </div>
  )
}