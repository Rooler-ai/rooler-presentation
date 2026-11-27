import * as React from "react";

import { Input } from "@/shared/ui/components/input";

export interface PhoneFieldProps
  extends Omit<React.ComponentProps<"input">, "type" | "inputMode" | "autoComplete"> {
  /** Override autoComplete if the field lives inside a non-contact form. */
  autoComplete?: string;
}

/**
 * Thin wrapper over `<Input>` that fixes the props required for a phone number:
 * `type="tel"`, `inputMode="tel"`, `autoComplete="tel"`. Pair with
 * `phoneSchema` / `optionalPhoneSchema` in `@/shared/schemas` — the schema
 * normalizes to E.164 on parse so the raw user input can stay human-typed.
 */
export const PhoneField = React.forwardRef<HTMLInputElement, PhoneFieldProps>(function PhoneField(
  { autoComplete = "tel", placeholder = "(555) 123-4567", ...rest },
  ref,
) {
  return (
    <Input
      ref={ref}
      type="tel"
      inputMode="tel"
      autoComplete={autoComplete}
      placeholder={placeholder}
      {...rest}
    />
  );
});
