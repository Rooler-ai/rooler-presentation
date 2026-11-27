"use client"

import Image from "next/image"
import { Button } from "@/shared/ui/components/button"

interface EmailSorryProps {
  onClose: () => void
}

export default function EmailSorry({ onClose }: EmailSorryProps) {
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
          <h2 className="text-xl font-semibold mb-2">No Load Available</h2>
          <p className="text-muted-foreground text-sm max-w-xs">
            You need to assign a load to this driver before associating email threads.
          </p>
        </div>
      </div>

      {/* Action Button */}
      <div className="space-y-3">
        <Button onClick={onClose} className="w-full min-w-32">
          Close
        </Button>
        <p className="text-xs text-muted-foreground text-center">
          Assign a load first, then try again
        </p>
      </div>
    </div>
  )
}
