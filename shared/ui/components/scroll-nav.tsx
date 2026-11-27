"use client"

import * as React from "react"
import { cn } from "@/shared/lib/cn"

interface ScrollNavProps {
  sections: Array<{ id: string; label: string }>
  activeSection: string
  onSectionChange?: (sectionId: string) => void
  className?: string
}

export function ScrollNav({ sections, activeSection, onSectionChange, className }: ScrollNavProps) {
  const scrollToSection = (sectionId: string) => {
    onSectionChange?.(sectionId)
    const element = document.getElementById(sectionId)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <nav className={cn("flex flex-col gap-y-1 text-sm", className)}>
      {sections.map((section) => (
        <button
          key={section.id}
          onClick={() => scrollToSection(section.id)}
          className={cn(
            "group outline-none w-full px-1.5 border-r-2 border-transparent text-muted-foreground transition-colors text-left",
            activeSection === section.id && "border-primary text-primary"
          )}
        >
          <div className="py-2 px-3 rounded-lg duration-150 group-hover:text-primary group-hover:bg-accent font-medium">
            {section.label}
          </div>
        </button>
      ))}
    </nav>
  )
}

interface ScrollNavMobileSelectProps {
  sections: Array<{ id: string; label: string }>
  activeSection: string
  onSectionChange?: (sectionId: string) => void
  className?: string
}

export function ScrollNavMobileSelect({ sections, activeSection, onSectionChange, className }: ScrollNavMobileSelectProps) {
  const scrollToSection = (sectionId: string) => {
    onSectionChange?.(sectionId)
    const element = document.getElementById(sectionId)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className={cn("relative text-muted-foreground sm:hidden", className)}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
        fill="currentColor"
        className="pointer-events-none w-5 h-5 absolute right-2 inset-y-0 my-auto"
      >
        <path
          fillRule="evenodd"
          d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
          clipRule="evenodd"
        />
      </svg>
      <select
        value={activeSection}
        className="py-2 px-3 w-full bg-background appearance-none outline-none border rounded-lg shadow-sm focus:border-primary focus:ring-2 focus:ring-primary/20 text-sm"
        onChange={(e) => scrollToSection(e.target.value)}
      >
        {sections.map((section) => (
          <option key={section.id} value={section.id}>
            {section.label}
          </option>
        ))}
      </select>
    </div>
  )
}
