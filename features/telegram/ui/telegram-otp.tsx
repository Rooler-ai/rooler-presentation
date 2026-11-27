"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useId, useState, useEffect } from "react";
import { OTPInput, SlotProps } from "input-otp";
import Image from "next/image";
import {} from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { Label } from "@/shared/ui/components/label";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { useTelegramError } from "../hooks/use-telegram-auth";

interface TelegramOTPProps {
  phoneNumber: string;
  onOTPSubmit: (otp: string) => void;
  onBack: () => void;
  onResendCode?: () => void;
  isLoading?: boolean;
}

export default function TelegramOTP({
  phoneNumber,
  onOTPSubmit,
  onBack,
  onResendCode,
  isLoading,
}: TelegramOTPProps) {
  const id = useId();
  const [otpValue, setOtpValue] = useState("");
  const error = useTelegramError();

  // Show error toast when error changes
  useEffect(() => {
    if (error) {
      showErrorToast(error);
    }
  }, [error]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpValue && otpValue.length === 5) {
      onOTPSubmit(otpValue);
    }
  };

  const handleOTPChange = (value: string) => {
    setOtpValue(value);
    // Auto-submit when 5 digits are entered
    if (value.length === 5) {
      onOTPSubmit(value);
    }
  };

  const handleResendClick = () => {
    if (onResendCode) {
      setOtpValue(""); // Clear OTP input
      onResendCode();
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
          <h2 className="text-xl font-semibold mb-2">Enter Verification Code</h2>
          <p className="text-muted-foreground text-sm">We sent a verification code to</p>
          <p className="text-sm font-medium">{phoneNumber}</p>
        </div>
      </div>

      {/* OTP Input Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-6">
        <div className="space-y-3">
          <Label htmlFor={id} className="text-sm font-medium block text-center">
            Login Code
          </Label>
          <div className="flex justify-center">
            <OTPInput
              id={id}
              value={otpValue}
              onChange={handleOTPChange}
              containerClassName="flex items-center gap-3 has-disabled:opacity-50"
              maxLength={5}
              render={({ slots }) => (
                <div className="flex gap-2">
                  {slots.map((slot, idx) => (
                    <Slot key={idx} {...slot} />
                  ))}
                </div>
              )}
            />
          </div>
          <p className="text-xs text-muted-foreground text-center">
            Enter the 5-digit code you received
          </p>
        </div>

        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            className="flex-1"
            disabled={isLoading}
          >
            Back
          </Button>
          <Button
            type="submit"
            disabled={!otpValue || otpValue.length !== 5 || isLoading}
            className="flex-1"
          >
            {isLoading ? (
              <>
                <Spinner className="mr-2" />
                Verifying...
              </>
            ) : (
              "Verify"
            )}
          </Button>
        </div>
      </form>

      {/* Resend option */}
      {onResendCode && (
        <div className="text-center">
          <button
            type="button"
            onClick={handleResendClick}
            disabled={isLoading}
            className="text-sm text-muted-foreground hover:text-foreground underline disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Didn&apos;t receive the code? Resend
          </button>
        </div>
      )}
    </div>
  );
}

function Slot(props: SlotProps) {
  return (
    <div
      className={cn(
        "border-input bg-background text-foreground flex size-9 items-center justify-center rounded-md border font-medium shadow-xs transition-[color,box-shadow]",
        { "border-ring ring-ring/50 z-10 ring-[3px]": props.isActive },
      )}
    >
      {props.char !== null && <div>{props.char}</div>}
    </div>
  );
}
