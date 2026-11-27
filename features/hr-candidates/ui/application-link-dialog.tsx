"use client";

import { useMemo, useState } from "react";

import { usePipelineSourcesQuery } from "@/entities/hr-pipeline";
import { useSingleCompanyId } from "@/shared/tenancy";
import { FormModal, copyToClipboardWithToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconCopy06 } from "@/shared/ui/icons";

const NO_SOURCE = "";

/** "Indeed" → "indeed", "Truck stop flyer" → "truck-stop-flyer". */
const slugify = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * "Get the application link" — the selected company's Quick apply page
 * (`@/features/hiring-public`, `/hiring/apply/{company_uuid}`), to send a
 * driver straight into the pipeline without filling Add candidate by hand.
 * "Source" is the same list as Add candidate's "Where they came from"
 * (`usePipelineSourcesQuery`) — picking one appends `?src=` so a backend
 * tracked link matching that slug credits the right channel; with no match
 * (no tracked link made for it yet) the lead just falls back to the
 * company's default source, never an error.
 */
export function ApplicationLinkDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const companyUuid = useSingleCompanyId();
  const [sourceUuid, setSourceUuid] = useState(NO_SOURCE);
  const { data: sourcesData, isLoading: isSourcesLoading } = usePipelineSourcesQuery();
  const sources = sourcesData ?? [];

  const selected = sources.find((source) => source.uuid === sourceUuid);
  const url = useMemo(() => {
    if (!companyUuid || typeof window === "undefined") return "";
    const base = `${window.location.origin}/hiring/apply/${companyUuid}`;
    return selected ? `${base}?src=${encodeURIComponent(slugify(selected.name))}` : base;
  }, [companyUuid, selected]);

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setSourceUuid(NO_SOURCE);
      }}
      title="Application link"
    >
      {!companyUuid ? (
        <p className="text-sm font-medium text-label-tertiary">
          Select one company above to get its application link.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm font-medium text-label-secondary">
            The short form a driver fills from a job post, an ad or a flyer — a New lead, nothing
            more.
          </p>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-label-secondary">
              Source <span className="text-label-tertiary">· optional</span>
            </span>
            <Select value={sourceUuid} onValueChange={setSourceUuid} disabled={isSourcesLoading}>
              <SelectTrigger>
                <SelectValue placeholder="No source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_SOURCE}>No source</SelectItem>
                {sources.map((source) => (
                  <SelectItem key={source.uuid} value={source.uuid}>
                    {source.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-1.5">
            <Input readOnly value={url} className="h-9 flex-1 truncate text-xs" />
            <Button
              type="button"
              variant="outline"
              className="h-9 shrink-0 rounded-[10px] px-2.5 shadow-none"
              disabled={!url}
              onClick={() => copyToClipboardWithToast(url, "Application link")}
            >
              <IconCopy06 className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </FormModal>
  );
}
