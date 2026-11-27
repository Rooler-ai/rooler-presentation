"use client";

import { sopLanguageLabel, type SopDetail } from "@/entities/sop";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconInfoCircle, IconTranslate01 } from "@/shared/ui/icons";

import { sopLanguageChoices } from "../../lib";

/**
 * Above the text on the Read tab (backend handoff 22, "Reading in a
 * language"): a language switcher when the SOP reads in more than one (the
 * source first; an editor sees "behind" beside a translation made from an
 * older version), the read's `translation.notice` with a way back to the
 * source language when the translation is behind, and "AI draft, reviewed by
 * {name}" when a person reviewed an AI draft.
 */
export function SopLanguageBar({
  sop,
  onLanguageChange,
}: {
  sop: SopDetail;
  /** `null` = the SOP's own language. */
  onLanguageChange: (language: string | null) => void;
}) {
  const choices = sopLanguageChoices(sop);
  const shown = sop.language ?? sop.source_language;
  const translation = sop.translation ?? null;
  const aiNote =
    translation?.ai_note ??
    (translation?.origin === "ai_draft_reviewed"
      ? translation.reviewed_by
        ? `AI draft, reviewed by ${translation.reviewed_by}`
        : "AI draft, reviewed"
      : null);

  if (choices.length < 2 && !translation) return null;

  return (
    <div className="flex flex-col gap-2">
      {choices.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <IconTranslate01 className="size-4 text-label-secondary" aria-hidden />
          <Select
            value={shown}
            onValueChange={(code) => onLanguageChange(code === sop.source_language ? null : code)}
          >
            <SelectTrigger className="h-8 w-auto min-w-40 rounded-[10px] border-line shadow-none">
              <SelectValue aria-label="Language">{sopLanguageLabel(shown)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {choices.map((choice) => (
                <SelectItem key={choice.code} value={choice.code}>
                  <span className="flex items-center gap-2">
                    {choice.label}
                    {choice.source ? (
                      <span className="text-xs text-label-tertiary">original</span>
                    ) : null}
                    {choice.behind ? (
                      <span className="rounded-md bg-accent-orange/10 px-1.5 text-xs font-medium text-accent-orange">
                        Behind
                      </span>
                    ) : null}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {aiNote ? <span className="text-xs text-label-secondary">{aiNote}</span> : null}
        </div>
      ) : aiNote ? (
        <p className="text-xs text-label-secondary">{aiNote}</p>
      ) : null}

      {translation?.notice ? (
        <p
          role="status"
          className="flex flex-wrap items-start gap-x-2 gap-y-1 rounded-xl bg-accent-orange/10 px-3 py-2 text-sm text-label"
        >
          <IconInfoCircle className="mt-0.5 size-4 shrink-0 text-accent-orange" aria-hidden />
          <span className="min-w-0 flex-1">{translation.notice}</span>
          <button
            type="button"
            className="font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => onLanguageChange(null)}
          >
            Read it in {sopLanguageLabel(sop.source_language)}
          </button>
        </p>
      ) : null}
    </div>
  );
}
