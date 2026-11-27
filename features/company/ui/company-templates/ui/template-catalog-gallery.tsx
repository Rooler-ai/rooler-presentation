"use client";

import type { KeyboardEvent } from "react";
import { createElement, useMemo, useState } from "react";
import { Check, FileText, Maximize2, Search } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { ScrollArea } from "@/shared/ui/components/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";

import type { TemplateCategory, TemplateRead } from "@/shared/api/generated/models";

import { resolveTemplateUi } from "@/entities/templates";

import { getCatalogPreviewImageSrc } from "@/features/company/lib";
import { TemplateScaledPreviewViewport } from "./template-scaled-preview-viewport";

/** Portrait A4 aspect ratio (210 × 297 mm). */
const A4_ASPECT_CLASS = "aspect-[210/297]";

export type TemplateCatalogGalleryProps = {
  catalogSearch: string;
  onCatalogSearchChange: (value: string) => void;
  category: TemplateCategory | "all";
  onCategoryChange: (value: TemplateCategory | "all") => void;
  templates: TemplateRead[];
  isCatalogLoading: boolean;
  /** Catalog template UUIDs already attached to the company */
  attachedCatalogUuids?: ReadonlySet<string>;
  scrollAreaClassName?: string;
  selectedCatalogUuid: string | null;
  onSelectCatalogUuid: (uuid: string) => void;
  disabled?: boolean;
};

export const TemplateCatalogGallery = ({
  catalogSearch,
  onCatalogSearchChange,
  category,
  onCategoryChange,
  templates,
  isCatalogLoading,
  attachedCatalogUuids,
  scrollAreaClassName,
  selectedCatalogUuid,
  onSelectCatalogUuid,
  disabled = false,
}: TemplateCatalogGalleryProps) => {
  const [previewZoomTemplate, setPreviewZoomTemplate] = useState<TemplateRead | null>(null);

  const catalogZoomLive = useMemo(() => {
    if (!previewZoomTemplate) return null;
    const registryItem = resolveTemplateUi(previewZoomTemplate);
    if (!registryItem) return null;
    const defaults = registryItem.getDefaults({
      catalog: previewZoomTemplate,
      companyParams: null,
    });
    const companyParams = registryItem.valuesToParams(defaults);
    return { Preview: registryItem.Preview, companyParams };
  }, [previewZoomTemplate]);

  const zoomStaticSrc = previewZoomTemplate ? getCatalogPreviewImageSrc(previewZoomTemplate) : null;

  const handleCardKeyDown = (uuid: string, event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (!disabled) onSelectCatalogUuid(uuid);
  };

  return (
    <>
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="min-w-0 flex-1 space-y-2">
          <Label
            htmlFor="catalog-search"
            className="text-muted-foreground text-xs font-medium uppercase tracking-wide"
          >
            Search
          </Label>
          <div className="relative">
            <Search
              className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              id="catalog-search"
              value={catalogSearch}
              onChange={(e) => onCatalogSearchChange(e.target.value)}
              placeholder="Search by name…"
              disabled={disabled}
              className="rounded-xl ps-9"
            />
          </div>
        </div>
        <div className="w-full space-y-2 md:w-[200px] md:shrink-0">
          <Label
            id="catalog-category-label"
            className="text-muted-foreground text-xs font-medium uppercase tracking-wide"
          >
            Category
          </Label>
          <Select
            value={category}
            onValueChange={(v) => onCategoryChange(v as TemplateCategory | "all")}
            disabled={disabled}
            aria-labelledby="catalog-category-label"
          >
            <SelectTrigger aria-labelledby="catalog-category-label" className="rounded-xl">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="acc">acc</SelectItem>
              <SelectItem value="work">work</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <ScrollArea
        className={cn(
          "mt-5 rounded-xl border border-border/70 bg-muted/20",
          scrollAreaClassName ?? "h-[520px]",
        )}
      >
        {isCatalogLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12">
            <Spinner className="size-6" aria-hidden />
            <p className="text-muted-foreground text-sm">Loading catalog…</p>
          </div>
        ) : templates.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <FileText className="text-muted-foreground/40 size-10" aria-hidden />
            <p className="text-muted-foreground text-sm">No templates match your filters.</p>
          </div>
        ) : (
          <div
            className="flex gap-4 p-3 sm:grid-cols-2 lg:grid-cols-3"
            role="listbox"
            aria-label="Catalog templates"
            aria-multiselectable="false"
          >
            {templates.map((t) => {
              const isActive = selectedCatalogUuid === t.uuid;
              const isAttached = attachedCatalogUuids?.has(t.uuid) ?? false;
              const previewSrc = getCatalogPreviewImageSrc(t);
              const hasPreviewImage = previewSrc !== null;

              return (
                <div
                  key={t.uuid}
                  role="option"
                  aria-selected={isActive}
                  tabIndex={disabled ? -1 : 0}
                  className={cn(
                    "group relative aspect-[210/297] w-full cursor-pointer overflow-hidden rounded-xl border-2 bg-card text-left shadow-md outline-none transition-all",
                    "hover:border-primary/35 hover:shadow-lg",
                    "focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background max-w-[260px]",
                    isActive ? "border-primary ring-primary/25 ring-2" : "border-border/70",
                    disabled && "pointer-events-none opacity-60",
                  )}
                  aria-label={`Select template ${t.name}`}
                  onClick={() => !disabled && onSelectCatalogUuid(t.uuid)}
                  onKeyDown={(e) => handleCardKeyDown(t.uuid, e)}
                >
                  <div className="absolute inset-x-1.5 top-1.5 bottom-[5.25rem] overflow-hidden rounded-lg bg-muted/25 shadow-inner ring-1 ring-border/50 dark:bg-muted/15">
                    <div
                      className={cn(
                        A4_ASPECT_CLASS,
                        "relative h-full w-full rounded-lg bg-gradient-to-b from-zinc-50 to-zinc-100/90 ring-1 ring-zinc-300/40 dark:from-zinc-900 dark:to-zinc-950 dark:ring-zinc-700/55",
                      )}
                      aria-hidden={hasPreviewImage}
                    >
                      {previewSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element -- small static SVGs from public; avoid optimizer churn for catalog grid
                        <img
                          src={previewSrc}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="pointer-events-none h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center">
                          <FileText className="size-5 text-muted-foreground/50" aria-hidden />
                          <span className="text-muted-foreground text-[10px] leading-tight">
                            No thumbnail
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    disabled={disabled}
                    aria-label={`Open large preview of ${t.name}`}
                    title="Large preview"
                    className={cn(
                      "absolute end-2 top-2 z-20 size-8 rounded-lg shadow-md ring-1 ring-border/70 backdrop-blur-sm transition-opacity duration-150",
                      "opacity-100 pointer-events-auto",
                      "sm:opacity-0 sm:pointer-events-none",
                      "sm:group-hover:pointer-events-auto sm:group-hover:opacity-100",
                      "sm:group-focus-within:pointer-events-auto sm:group-focus-within:opacity-100",
                      "focus-visible:pointer-events-auto focus-visible:opacity-100",
                    )}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewZoomTemplate(t);
                    }}
                  >
                    <Maximize2 className="size-4" aria-hidden />
                  </Button>

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-card via-card/95 to-transparent pb-2.5 pt-12">
                    <div className="pointer-events-none flex items-start justify-between gap-2 px-2.5">
                      <p className="line-clamp-2 flex-1 text-xs font-semibold leading-snug sm:text-sm">
                        {t.name}
                      </p>
                      {isActive ? (
                        <span className="bg-primary text-primary-foreground flex size-5 shrink-0 items-center justify-center rounded-full shadow-sm ">
                          <Check className="size-2 sm:size-4" aria-hidden />
                        </span>
                      ) : (
                        <FileText
                          className="text-muted-foreground mt-0.5 size-4 shrink-0 opacity-35 group-hover:opacity-55"
                          aria-hidden
                        />
                      )}
                    </div>
                    <div className="pointer-events-none mt-1 flex flex-wrap gap-1 px-2.5">
                      <Badge
                        variant="outline"
                        className="rounded px-1.5 py-0 text-[10px] font-normal"
                      >
                        {t.category}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="rounded px-1.5 py-0 font-mono text-[10px]"
                      >
                        {t.type}
                      </Badge>
                      {isAttached ? (
                        <Badge
                          variant="outline"
                          className="rounded border-emerald-600/45 px-1.5 py-0 text-[10px] text-emerald-700 dark:text-emerald-400"
                        >
                          Attached
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>
      <Dialog
        open={previewZoomTemplate !== null}
        onOpenChange={(open) => !open && setPreviewZoomTemplate(null)}
      >
        <DialogContent className="flex max-h-[88vh] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
          <DialogHeader className="shrink-0 border-b px-6 py-4 text-left">
            <DialogTitle>Template preview</DialogTitle>
            <DialogDescription className="line-clamp-2">
              {previewZoomTemplate?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="bg-muted/25 max-h-[min(72vh,760px)] overflow-auto px-4 py-6 sm:px-8">
            {previewZoomTemplate && catalogZoomLive ? (
              <TemplateScaledPreviewViewport
                key={previewZoomTemplate.uuid}
                ariaLabel={`Live layout preview of ${previewZoomTemplate.name}`}
                outerClassName="border-0 bg-transparent p-0 shadow-none sm:p-0"
                viewportClassName="h-[min(58vh,620px)] w-full overflow-auto rounded-lg bg-muted/30"
              >
                {createElement(catalogZoomLive.Preview, {
                  template: previewZoomTemplate,
                  companyParams: catalogZoomLive.companyParams,
                })}
              </TemplateScaledPreviewViewport>
            ) : previewZoomTemplate && zoomStaticSrc ? (
              <div className="mx-auto flex w-full max-w-[520px] justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- static catalog thumb when no registry preview */}
                <img
                  src={zoomStaticSrc}
                  alt={`Preview of ${previewZoomTemplate.name}`}
                  decoding="async"
                  className="h-auto max-h-[min(68vh,720px)] w-full rounded-xl object-contain shadow-md ring-1 ring-zinc-300/50 dark:ring-zinc-700/60"
                />
              </div>
            ) : previewZoomTemplate ? (
              <div className="text-muted-foreground flex justify-center px-4 py-10 text-center text-sm">
                No live layout preview for this template.
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
