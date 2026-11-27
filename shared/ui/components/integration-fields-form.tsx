"use client";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Switch } from "@/shared/ui/components/switch";

import {
  isBooleanField,
  isIntegerField,
  type IntegrationConfigSchema,
  type IntegrationField,
} from "@/shared/lib/integrations-config-schema";

export type IntegrationFieldsFormProps = {
  schema: IntegrationConfigSchema;
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  disabled?: boolean;
  /** Prefix for input ids to keep them unique when multiple forms are mounted. */
  idPrefix?: string;
  /** 1 (default) stacks fields vertically; 2 lays them out in two columns on sm+. */
  columns?: 1 | 2;
};

type FieldRowProps = {
  field: IntegrationField;
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  disabled?: boolean;
  idPrefix: string;
};

const FieldRow = ({ field, values, onChange, disabled, idPrefix }: FieldRowProps) => {
  const id = `${idPrefix}-${field.name}`;
  const requiredMark = field.required ? (
    <span aria-hidden className="text-destructive font-semibold">
      {" "}
      *
    </span>
  ) : null;
  const secret = field.secret === true;
  const help = field.help;

  if (!secret && isBooleanField(field.type)) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex flex-row items-center justify-between gap-4 rounded-lg border border-border/60 px-3 py-2">
          <Label htmlFor={id} className="text-sm font-medium">
            {field.label}
            {requiredMark}
          </Label>
          <Switch
            id={id}
            checked={Boolean(values[field.name])}
            disabled={disabled}
            aria-label={field.label}
            onCheckedChange={(next) => onChange({ ...values, [field.name]: Boolean(next) })}
          />
        </div>
        {help ? <p className="text-muted-foreground text-xs">{help}</p> : null}
      </div>
    );
  }

  const strVal =
    typeof values[field.name] === "string"
      ? (values[field.name] as string)
      : values[field.name] != null
        ? String(values[field.name])
        : "";
  const inputType = secret ? "password" : isIntegerField(field.type) ? "number" : "text";

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>
        {field.label}
        {requiredMark}
      </Label>
      <Input
        id={id}
        type={inputType}
        value={strVal}
        disabled={disabled}
        autoComplete={secret ? "new-password" : "off"}
        aria-required={field.required}
        placeholder={secret ? "••••••••" : undefined}
        onChange={(e) => onChange({ ...values, [field.name]: e.target.value })}
      />
      {help ? <p className="text-muted-foreground text-xs">{help}</p> : null}
      {secret && !help ? (
        <p className="text-muted-foreground text-xs">
          Saved secrets are write-only; enter a new value to replace.
        </p>
      ) : null}
    </div>
  );
};

/**
 * Renders inputs for both `config` and `credentials` fields of a provider's
 * resolved integration schema. Non-secret config fields come first, then
 * credentials; fields the provider marks `advanced` sit behind a disclosure.
 */
export const IntegrationFieldsForm = ({
  schema,
  values,
  onChange,
  disabled,
  idPrefix = "integration-field",
  columns = 1,
}: IntegrationFieldsFormProps) => {
  const gridClass = columns === 2 ? "grid gap-4 sm:grid-cols-2" : "grid gap-4";
  const fields = [...schema.config, ...schema.credentials];
  const advanced = fields.filter((field) => field.advanced);
  const renderRow = (field: IntegrationField) => (
    <FieldRow
      key={`${field.secret ? "credential" : "config"}-${field.name}`}
      field={field}
      values={values}
      onChange={onChange}
      disabled={disabled}
      idPrefix={idPrefix}
    />
  );

  return (
    <div className="grid gap-4">
      <div className={gridClass}>{fields.filter((field) => !field.advanced).map(renderRow)}</div>
      {advanced.length > 0 ? (
        <Collapsible>
          <CollapsibleTrigger className="text-sm font-medium text-label-secondary hover:text-label">
            Advanced
          </CollapsibleTrigger>
          <CollapsibleContent className={`${gridClass} pt-4`}>
            {advanced.map(renderRow)}
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </div>
  );
};
