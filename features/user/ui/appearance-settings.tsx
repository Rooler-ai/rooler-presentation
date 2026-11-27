"use client";

import { useId, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { useBrandTheme } from "@/shared/hooks/use-brand-theme";
import { BRAND_THEMES, isBrandTheme, type BrandTheme } from "@/shared/lib/brand-theme";
import { cn } from "@/shared/lib/cn";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { IconCheckCircle } from "@/shared/ui/icons";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

/**
 * How each brand colour is shown on its card: the fill it paints buttons and the
 * active item with, the ink its text accents take, and a line under the name.
 * Links stay blue under every brand, so the preview's link line is always blue.
 */
const BRAND_PREVIEW: Record<BrandTheme, { fill: string; ink: string; description: string }> = {
  blue: {
    fill: "bg-accent-blue",
    ink: "bg-accent-blue",
    description: "The original Rooler blue",
  },
  lime: {
    fill: "bg-riley",
    ink: "bg-riley-foreground/60",
    description: "Riley lime on buttons, switches and selections",
  },
};

/**
 * A miniature of the app in one brand colour: rail with its active item, header,
 * two panels. Drawn with tokens, so it follows the colour mode of the subtree it
 * sits in (`.light-scope` / `.dark` islands for the colour-mode cards).
 */
function AppPreview({ brand, className }: { brand: BrandTheme; className?: string }) {
  const { fill, ink } = BRAND_PREVIEW[brand];
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-[88px] w-full overflow-hidden rounded-md border border-line bg-surface-secondary",
        className,
      )}
    >
      <span className="flex w-[52px] shrink-0 flex-col gap-1 border-r border-line bg-surface p-1.5">
        <span className={cn("h-2 w-full rounded-[3px]", fill)} />
        <span className="h-1.5 w-4/5 rounded-[3px] bg-line" />
        <span className="h-1.5 w-3/5 rounded-[3px] bg-line" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex h-3.5 shrink-0 items-center justify-end border-b border-line bg-surface px-1.5">
          <span className={cn("h-1.5 w-6 rounded-[3px]", fill)} />
        </span>
        <span className="flex flex-1 flex-col gap-1 p-1.5">
          <span className="flex flex-1 flex-col justify-center gap-1 rounded-[3px] border border-line bg-surface px-1.5">
            <span className="h-1 w-2/3 rounded-full bg-accent-blue" />
            <span className={cn("h-1 w-1/3 rounded-full", ink)} />
          </span>
          <span className="flex-1 rounded-[3px] border border-line bg-surface" />
        </span>
      </span>
    </span>
  );
}

type ColorMode = "light" | "dark" | "system";

const COLOR_MODES: { value: ColorMode; label: string; description: string }[] = [
  { value: "light", label: "Light", description: "Light surfaces with dark text" },
  { value: "dark", label: "Dark", description: "Dark surfaces with light text" },
  { value: "system", label: "System", description: "Follows your device's setting" },
];

/** The app miniature in one colour mode — System is light and dark split down the middle. */
function ColorModePreview({ mode, brand }: { mode: ColorMode; brand: BrandTheme }) {
  if (mode !== "system") {
    return (
      <span className={cn("block", mode === "light" ? "light-scope" : "dark")}>
        <AppPreview brand={brand} />
      </span>
    );
  }
  return (
    <span aria-hidden className="relative block">
      <span className="light-scope block">
        <AppPreview brand={brand} />
      </span>
      <span className="dark absolute inset-0 block [clip-path:inset(0_0_0_50%)]">
        <AppPreview brand={brand} />
      </span>
    </span>
  );
}

/**
 * One option of a picker: a radio card with a preview, the name, a check badge
 * when picked and a line under the name.
 */
function OptionCard({
  id,
  value,
  label,
  description,
  preview,
}: {
  id: string;
  value: string;
  label: string;
  description: string;
  preview: ReactNode;
}) {
  return (
    <label className="relative block cursor-pointer">
      <RadioGroupItem id={id} value={value} className="peer sr-only" />
      <span className="flex h-full flex-col gap-2 rounded-xl border border-line bg-surface p-3 transition-[border-color,box-shadow] peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50 hover:border-label-quaternary peer-data-[state=checked]:border-primary peer-data-[state=checked]:ring-1 peer-data-[state=checked]:ring-primary [&_[data-check]]:hidden peer-data-[state=checked]:[&_[data-check]]:block">
        {preview}
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-label">{label}</span>
          <IconCheckCircle data-check className="size-5 shrink-0 text-primary" aria-hidden />
        </span>
        <span className="text-xs leading-[18px] text-label-secondary">{description}</span>
      </span>
    </label>
  );
}

/** A picker block: heading, one-line description, then the card grid. */
function PickerSection({
  title,
  description,
  value,
  onValueChange,
  children,
}: {
  title: string;
  description: string;
  value: string | undefined;
  onValueChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="space-y-3" aria-labelledby={`${id}-title`}>
      <div className="space-y-0.5">
        <h3 id={`${id}-title`} className="text-base font-medium text-label">
          {title}
        </h3>
        <p className="text-sm text-label-secondary">{description}</p>
      </div>
      <RadioGroup
        aria-labelledby={`${id}-title`}
        className="grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-3"
        value={value}
        onValueChange={onValueChange}
      >
        {children}
      </RadioGroup>
    </section>
  );
}

/**
 * Light / dark / system (next-themes). The previews are drawn in the picked brand
 * colour, so both pickers show what the app will look like.
 */
function ColorModePicker({ brand }: { brand: BrandTheme }) {
  const id = useId();
  const { theme, setTheme } = useTheme();
  return (
    <PickerSection
      title="Theme"
      description="Choose between light, dark, or system theme."
      value={theme}
      onValueChange={setTheme}
    >
      {COLOR_MODES.map((item) => (
        <OptionCard
          key={item.value}
          id={`${id}-${item.value}`}
          value={item.value}
          label={item.label}
          description={item.description}
          preview={<ColorModePreview mode={item.value} brand={brand} />}
        />
      ))}
    </PickerSection>
  );
}

/**
 * The brand colour, a second axis beside light / dark (`shared/lib/brand-theme`):
 * saved in this browser and applied at once. Cards with a preview, a name and a
 * line on what changes.
 */
function BrandColorPicker({
  theme,
  setTheme,
}: {
  theme: BrandTheme;
  setTheme: (theme: BrandTheme) => void;
}) {
  const id = useId();
  return (
    <PickerSection
      title="Brand color"
      description="Recolors buttons, switches and selections. Links stay blue. Previews follow the selected color mode."
      value={theme}
      onValueChange={(value) => {
        if (isBrandTheme(value)) setTheme(value);
      }}
    >
      {BRAND_THEMES.map((item) => (
        <OptionCard
          key={item.value}
          id={`${id}-${item.value}`}
          value={item.value}
          label={item.label}
          description={BRAND_PREVIEW[item.value].description}
          preview={<AppPreview brand={item.value} />}
        />
      ))}
    </PickerSection>
  );
}

/** Account settings › Appearance: the colour mode and the brand colour, both per browser. */
export function AppearanceSettings() {
  const brand = useBrandTheme();
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-4">
      <SettingsPageHeader title="Appearance" description="Customize the appearance of the app." />
      <div className="flex flex-col gap-6">
        <ColorModePicker brand={brand.theme} />
        <BrandColorPicker theme={brand.theme} setTheme={brand.setTheme} />
      </div>
    </div>
  );
}
