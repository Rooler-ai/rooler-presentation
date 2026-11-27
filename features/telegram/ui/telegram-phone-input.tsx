"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import React, { useId, useState, useEffect } from "react";
import { ChevronDownIcon, PhoneIcon } from "lucide-react";
import * as RPNInput from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import Image from "next/image";

import { cn } from "@/shared/lib/cn";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { useTelegramError } from "../hooks/use-telegram-auth";

interface TelegramPhoneInputProps {
  onPhoneSubmit: (phoneNumber: string) => void;
  onBack?: () => void;
  isLoading?: boolean;
}

export default function TelegramPhoneInput({
  onPhoneSubmit,
  onBack,
  isLoading,
}: TelegramPhoneInputProps) {
  const id = useId();
  const [value, setValue] = useState("");
  const error = useTelegramError();

  // Show error toast when error changes
  useEffect(() => {
    if (error) {
      showErrorToast(error);
    }
  }, [error]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value) {
      onPhoneSubmit(value);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-full p-6 space-y-6">
      {/* Telegram Logo */}
      <div className="flex flex-col items-center space-y-4">
        <Image
          src="/svg/telegram.svg"
          alt="Telegram"
          width={80}
          height={80}
          className="object-contain dark:invert dark:brightness-0 dark:filter"
        />
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Connect Your Telegram</h2>
          <p className="text-muted-foreground text-sm">
            Enter your phone number to link your Telegram account
          </p>
        </div>
      </div>

      {/* Phone Input Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4">
        <div className="space-y-2" dir="ltr">
          <Label htmlFor={id} className="text-sm font-medium">
            Phone Number
          </Label>
          <RPNInput.default
            className="flex rounded-md shadow-xs"
            international
            flagComponent={FlagComponent}
            countrySelectComponent={CountrySelect}
            inputComponent={PhoneInput}
            id={id}
            placeholder="Enter phone number"
            value={value}
            onChange={(newValue) => setValue(newValue ?? "")}
          />
        </div>

        <div className="flex gap-2 pt-2">
          {onBack && (
            <Button
              type="button"
              variant="outline"
              onClick={onBack}
              className="flex-1"
              disabled={isLoading}
            >
              Back
            </Button>
          )}
          <Button type="submit" disabled={!value || isLoading} className="flex-1">
            {isLoading ? (
              <>
                <Spinner className="mr-2" />
                Sending...
              </>
            ) : (
              "Continue"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

const PhoneInput = ({ className, ...props }: React.ComponentProps<"input">) => {
  return (
    <Input
      data-slot="phone-input"
      className={cn("-ms-px rounded-s-none shadow-none focus-visible:z-10", className)}
      {...props}
    />
  );
};

PhoneInput.displayName = "PhoneInput";

type CountrySelectProps = {
  disabled?: boolean;
  value: RPNInput.Country;
  onChange: (value: RPNInput.Country) => void;
  options: { label: string; value: RPNInput.Country | undefined }[];
};

const CountrySelect = ({ disabled, value, onChange, options }: CountrySelectProps) => {
  const handleSelect = (event: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(event.target.value as RPNInput.Country);
  };

  return (
    <div className="border-input bg-background text-muted-foreground focus-within:border-ring focus-within:ring-ring/50 hover:bg-accent hover:text-foreground has-aria-invalid:border-destructive/60 has-aria-invalid:ring-destructive/20 dark:has-aria-invalid:ring-destructive/40 relative inline-flex items-center self-stretch rounded-s-md border py-2 ps-3 pe-2 transition-[color,box-shadow] outline-none focus-within:z-10 focus-within:ring-[3px] has-disabled:pointer-events-none has-disabled:opacity-50">
      <div className="inline-flex items-center gap-1" aria-hidden="true">
        <FlagComponent country={value} countryName={value} aria-hidden="true" />
        <span className="text-muted-foreground/80">
          <ChevronDownIcon size={16} aria-hidden="true" />
        </span>
      </div>
      <select
        disabled={disabled}
        value={value}
        onChange={handleSelect}
        className="absolute inset-0 text-sm opacity-0"
        aria-label="Select country"
      >
        <option key="default" value="">
          Select a country
        </option>
        {options
          .filter((x) => x.value)
          .map((option, i) => (
            <option key={option.value ?? `empty-${i}`} value={option.value}>
              {option.label} {option.value && `+${RPNInput.getCountryCallingCode(option.value)}`}
            </option>
          ))}
      </select>
    </div>
  );
};

const FlagComponent = ({ country, countryName }: RPNInput.FlagProps) => {
  const Flag = flags[country];

  return (
    <span className="w-5 overflow-hidden rounded-sm">
      {Flag ? <Flag title={countryName} /> : <PhoneIcon size={16} aria-hidden="true" />}
    </span>
  );
};
