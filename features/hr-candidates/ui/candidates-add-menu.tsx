"use client";

import { useState } from "react";

import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconPlus } from "@/shared/ui/icons";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { ApplicationLinkDialog } from "./application-link-dialog";
import { CreateCandidateDialog } from "./create-candidate-dialog";

/**
 * The Candidates page header's "+ Add candidates" CTA: add one by hand, or copy
 * the public application link. Starting a candidate opens a hiring case
 * (`POST /hr/hiring-cases`), so it is gated by `hiring_case:create`.
 */
export function CandidatesAddMenu() {
  const canCreate = useCan(PERMISSIONS.HIRING_CASE_CREATE);
  const [createOpen, setCreateOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);

  if (!canCreate) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button className="h-9 cursor-pointer gap-1.5 rounded-[10px] px-3 shadow-none">
            {/* Figma 6949:111967: a 16px plus. */}
            <IconPlus className="size-4" aria-hidden="true" />
            Add candidates
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setCreateOpen(true)}>Add manually</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setLinkOpen(true)}>
            Copy application link
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateCandidateDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ApplicationLinkDialog open={linkOpen} onOpenChange={setLinkOpen} />
    </>
  );
}
