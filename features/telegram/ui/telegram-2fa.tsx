"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useId, useState, useEffect } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import Image from "next/image";

import { Label } from "@/shared/ui/components/label";
import { Input } from "@/shared/ui/components/input";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { useTelegramError } from "../hooks/use-telegram-auth";

interface Telegram2FAProps {
  phoneNumber: string;
  onPasswordSubmit: (password: string) => void;
  onBack: () => void;
  isLoading?: boolean;
}

export default function Telegram2FA({
  phoneNumber,
  onPasswordSubmit,
  onBack,
  isLoading,
}: Telegram2FAProps) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const error = useTelegramError();

  const toggleVisibility = () => setIsVisible((prevState) => !prevState);

  // Show error toast when error changes
  useEffect(() => {
    if (error) {
      showErrorToast(error);
    }
  }, [error]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim()) {
      onPasswordSubmit(password);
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
          <h2 className="text-xl font-semibold mb-2">Two-Factor Authentication</h2>
          <p className="text-muted-foreground text-sm">
            Your account has additional password protection
          </p>
          <p className="text-sm font-medium mt-1">{phoneNumber}</p>
        </div>
      </div>

      {/* Password Input Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-6">
        <div className="space-y-3">
          <Label htmlFor={id} className="text-sm font-medium block">
            Two-Factor Password
          </Label>
          <div className="relative">
            <Input
              id={id}
              className="pe-9"
              placeholder="Enter your password"
              type={isVisible ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            <button
              className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 transition-[color,box-shadow] outline-none hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={toggleVisibility}
              aria-label={isVisible ? "Hide password" : "Show password"}
              aria-pressed={isVisible}
              aria-controls="password"
            >
              {isVisible ? (
                <EyeOffIcon size={16} aria-hidden="true" />
              ) : (
                <EyeIcon size={16} aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Enter the password you set up for two-factor authentication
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
          <Button type="submit" disabled={!password.trim() || isLoading} className="flex-1">
            {isLoading ? (
              <>
                <Spinner className="mr-2" />
                Verifying...
              </>
            ) : (
              "Continue"
            )}
          </Button>
        </div>
      </form>

      {/* Help text */}
      <div className="text-center">
        <p className="text-xs text-muted-foreground">
          This is your Telegram 2FA password, not your account password
        </p>
      </div>
    </div>
  );
}
