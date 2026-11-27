"use client";

import { useRef, useState, type ReactNode } from "react";
import { Image as ImageIcon, Loader2 } from "lucide-react";

import { useReverseGeocodedAddress } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { showErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  IconCheckCircle,
  IconMarkerPin01,
  IconTrash01,
  IconUploadCloud01,
  IconXCircle,
} from "@/shared/ui/icons";

import {
  useAnswerPtiStepMutation,
  useDeletePtiStepMediaMutation,
  useUploadPtiStepMediaMutation,
} from "../hooks/use-pti-public-mutations";
import type { PTIStepResultRead } from "../model/types";

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center justify-center rounded-[10px] border border-line bg-surface px-2 text-xs/4 font-medium whitespace-nowrap text-label",
        className,
      )}
    >
      {children}
    </span>
  );
}

function stepChip(step: PTIStepResultRead): { label: string; tone: string } {
  if (step.outcome === "pass") return { label: "Pass", tone: "text-accent-green" };
  if (step.outcome === "fail") return { label: "Fail", tone: "text-accent-red" };
  if (step.status === "completed") return { label: "Done", tone: "text-accent-green" };
  return { label: "Not started", tone: "text-label-tertiary" };
}

/** Where a `location` step was answered — same map-free summary the fleet review screen shows. */
function LocationAnswer({ latitude, longitude }: { latitude: number; longitude: number }) {
  const { address, isResolving } = useReverseGeocodedAddress(latitude, longitude);
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-line bg-surface-card p-2.5">
      {address ? (
        <span className="text-sm font-medium text-label">{address}</span>
      ) : isResolving ? (
        <span className="text-sm text-label-tertiary">Locating…</span>
      ) : null}
      <span className="text-xs text-label-tertiary tabular-nums">
        {latitude.toFixed(5)}, {longitude.toFixed(5)}
      </span>
    </div>
  );
}

/**
 * One PTI step on the driver's no-login link: the input for its
 * `response_type`, an optional note, and photos when the step asks for them.
 * Every change PATCHes `{token}/steps/{step.uuid}` at once — there's no
 * separate "save" step, so leaving the page never loses an answer. `readOnly`
 * renders the same layout with every control disabled, once the inspection
 * has been submitted (the link stays open to review, never to edit).
 */
export function PtiPublicStepCard({
  token,
  step,
  position,
  readOnly,
}: {
  token: string;
  step: PTIStepResultRead;
  position: number;
  readOnly: boolean;
}) {
  const answer = useAnswerPtiStepMutation(token);
  const upload = useUploadPtiStepMediaMutation(token);
  const remove = useDeletePtiStepMediaMutation(token);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [locating, setLocating] = useState(false);
  const [pendingFileUuid, setPendingFileUuid] = useState<string | null>(null);

  const [noteDraft, setNoteDraft] = useState(step.note ?? "");
  const [textDraft, setTextDraft] = useState(step.value_text ?? "");
  const [numberDraft, setNumberDraft] = useState(step.value_number ?? "");

  const chip = stepChip(step);
  const media = step.media ?? [];
  const wantsPhotos = step.max_photos > 0;
  const canAddMore = media.length < step.max_photos;

  const commitNote = () => {
    if (noteDraft === (step.note ?? "")) return;
    answer.mutate({ stepUuid: step.uuid, data: { note: noteDraft || null } });
  };

  const handlePickFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = step.max_photos - media.length;
    const picked = Array.from(files).slice(0, Math.max(room, 0));
    if (picked.length === 0) {
      showErrorToast(`This step allows at most ${step.max_photos} photo(s).`);
      return;
    }
    upload.mutate({ stepUuid: step.uuid, files: picked });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRemove = (fileUuid: string) => {
    setPendingFileUuid(fileUuid);
    remove.mutate({ stepUuid: step.uuid, fileUuid }, { onSettled: () => setPendingFileUuid(null) });
  };

  const captureLocation = () => {
    if (!navigator.geolocation) {
      showErrorToast("This browser can't share your location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        answer.mutate(
          {
            stepUuid: step.uuid,
            data: { latitude: position.coords.latitude, longitude: position.coords.longitude },
          },
          { onSettled: () => setLocating(false) },
        );
      },
      () => {
        setLocating(false);
        showErrorToast("Couldn't get your location. Check the browser's location permission.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const latitude = step.latitude != null ? Number(step.latitude) : null;
  const longitude = step.longitude != null ? Number(step.longitude) : null;
  const hasLocation =
    latitude != null && longitude != null && !Number.isNaN(latitude) && !Number.isNaN(longitude);

  return (
    <div
      data-pti-public-step
      className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-tertiary text-sm font-semibold text-label tabular-nums">
            {position}
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-label">
              {step.label}
              {step.is_required ? <span className="text-accent-red"> *</span> : null}
            </span>
            {step.description ? (
              <span className="text-sm text-label-secondary">{step.description}</span>
            ) : null}
          </div>
        </div>
        <Chip className={chip.tone}>{chip.label}</Chip>
      </div>

      {step.example_image_urls?.[0] ? (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-label-tertiary">Example</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={step.example_image_urls[0]}
            alt=""
            className="h-40 w-full rounded-xl border border-line bg-surface-card object-cover"
          />
        </div>
      ) : null}

      {step.response_type === "pass_fail" ? (
        <div className="flex gap-2">
          <Button
            type="button"
            variant={step.outcome === "pass" ? "default" : "outline"}
            disabled={readOnly || answer.isPending}
            onClick={() => answer.mutate({ stepUuid: step.uuid, data: { outcome: "pass" } })}
            className="h-9 flex-1 cursor-pointer gap-1.5 rounded-[10px] shadow-none"
          >
            <IconCheckCircle className="size-4" aria-hidden="true" />
            Pass
          </Button>
          <Button
            type="button"
            variant={step.outcome === "fail" ? "default" : "outline"}
            disabled={readOnly || answer.isPending}
            onClick={() => answer.mutate({ stepUuid: step.uuid, data: { outcome: "fail" } })}
            className={cn(
              "h-9 flex-1 cursor-pointer gap-1.5 rounded-[10px] shadow-none",
              step.outcome === "fail" && "bg-accent-red text-white hover:bg-accent-red/90",
            )}
          >
            <IconXCircle className="size-4" aria-hidden="true" />
            Fail
          </Button>
        </div>
      ) : null}

      {step.response_type === "text" ? (
        <Textarea
          value={textDraft}
          onChange={(event) => setTextDraft(event.target.value)}
          onBlur={() => {
            if (textDraft === (step.value_text ?? "")) return;
            answer.mutate({ stepUuid: step.uuid, data: { value_text: textDraft || null } });
          }}
          disabled={readOnly}
          placeholder="Your answer"
          className="min-h-16 resize-none rounded-xl text-sm"
        />
      ) : null}

      {step.response_type === "number" ? (
        <Input
          type="number"
          inputMode="decimal"
          value={numberDraft}
          onChange={(event) => setNumberDraft(event.target.value)}
          onBlur={() => {
            const current = step.value_number ?? "";
            if (numberDraft === current) return;
            answer.mutate({
              stepUuid: step.uuid,
              data: { value_number: numberDraft === "" ? null : numberDraft },
            });
          }}
          disabled={readOnly}
          placeholder="Your answer"
          className="h-9 rounded-xl text-sm"
        />
      ) : null}

      {step.response_type === "location" ? (
        <div className="flex flex-col gap-2">
          {hasLocation ? <LocationAnswer latitude={latitude!} longitude={longitude!} /> : null}
          {!readOnly ? (
            <Button
              type="button"
              variant="outline"
              disabled={locating}
              onClick={captureLocation}
              className="h-9 w-fit cursor-pointer gap-1.5 rounded-[10px] shadow-none"
            >
              {locating ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <IconMarkerPin01 className="size-4" aria-hidden="true" />
              )}
              {hasLocation ? "Update my location" : "Share my location"}
            </Button>
          ) : null}
        </div>
      ) : null}

      {wantsPhotos ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {media.map((item) => (
              <div
                key={item.uuid}
                className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-card"
              >
                {item.content_type?.startsWith("image/") && item.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={item.original_filename}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-label-secondary">
                    <ImageIcon className="size-5" aria-hidden="true" />
                  </span>
                )}
                {!readOnly ? (
                  <button
                    type="button"
                    aria-label="Remove photo"
                    disabled={remove.isPending && pendingFileUuid === item.uuid}
                    onClick={() => handleRemove(item.uuid)}
                    className="absolute top-0.5 right-0.5 flex size-5 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white"
                  >
                    {remove.isPending && pendingFileUuid === item.uuid ? (
                      <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <IconTrash01 className="size-3" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </div>
            ))}
            {!readOnly && canAddMore ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={upload.isPending}
                className="flex size-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line text-label-tertiary"
              >
                {upload.isPending ? (
                  <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                ) : (
                  <IconUploadCloud01 className="size-5" aria-hidden="true" />
                )}
                <span className="text-[11px] font-medium">Add</span>
              </button>
            ) : null}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="hidden"
            onChange={(event) => handlePickFiles(event.target.files)}
          />
          <span className="text-xs font-medium text-label-tertiary">
            {media.length}/{step.max_photos} photos
            {step.min_photos > 0 ? ` · at least ${step.min_photos} required` : ""}
          </span>
        </div>
      ) : null}

      {!readOnly || step.note ? (
        <Textarea
          value={noteDraft}
          onChange={(event) => setNoteDraft(event.target.value)}
          onBlur={commitNote}
          disabled={readOnly}
          placeholder="Note (optional)"
          className="min-h-12 resize-none rounded-xl text-sm"
        />
      ) : null}
    </div>
  );
}
