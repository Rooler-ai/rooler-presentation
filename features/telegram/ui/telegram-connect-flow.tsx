"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { logger } from "@/shared/lib";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/components/alert-dialog";
import { Button } from "@/shared/ui/components/button";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";

import {
  useActiveTelegramSession,
  useIsTelegramLoading,
  useTelegramAuthActions,
  useTelegramAuthStage,
  useTelegramPhoneNumber,
  useTelegramSessions,
} from "../hooks/use-telegram-auth";
import { readIsTelegramConnected, readTelegramSessions } from "../model/telegram-sessions";
import { fetchTelegramTermsAccepted } from "../model/telegram-terms";
import TelegramTerms from "./telegram-terms";
import TelegramPhoneInput from "./telegram-phone-input";
import TelegramOTP from "./telegram-otp";
import Telegram2FA from "./telegram-2fa";

type TelegramSessionItem = ReturnType<typeof useTelegramSessions>[number];

/**
 * The connect-flow store already renders the failure (`error` on the store,
 * shown by the step forms) — the submit handlers only need the rejection
 * settled so the forms don't surface an unhandled rejection. HTTP failures are
 * already reported by the interceptor (no-op here); a store throw becomes the
 * only report (F054).
 */
const reportAuthStepFailure = (step: string) => (error: unknown) => {
  logger.captureException(error, { source: `telegram-connect-flow/${step}` });
};

/**
 * Activate / disconnect have no step form to render their error, so they say
 * it themselves.
 */
const reportSessionFailure = (step: string, message: string) => (error: unknown) => {
  reportAuthStepFailure(step)(error);
  showApiErrorToast(error, message);
};

/**
 * The Telegram connect flow as a controlled dialog: terms → phone → OTP → 2FA,
 * or session management once connected. Telegram is not a Nango provider — the
 * catalog card for it can't open the generic connect popup, so the
 * integrations page mounts this flow and routes the card's click here
 * (a slot at the app layer; FSD forbids features/integrations importing this
 * feature directly).
 */
export function TelegramConnectFlow({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const sessions = useTelegramSessions();
  const activeSession = useActiveTelegramSession();
  const authStage = useTelegramAuthStage();
  const isLoading = useIsTelegramLoading();
  const phoneNumber = useTelegramPhoneNumber();
  const {
    acceptTerms,
    setAuthStage,
    startAuth,
    resendCode,
    verifyCode,
    verify2FA,
    activateSession,
    disconnectSession,
    clearError,
  } = useTelegramAuthActions();

  const [isAcceptingTerms, setIsAcceptingTerms] = useState(false);
  const [disconnectTarget, setDisconnectTarget] = useState<TelegramSessionItem | null>(null);

  const connectedCount = sessions.length;
  const alreadyConnected = connectedCount > 0;

  /**
   * The first step is decided from the consent read itself (cached after the
   * bootstrap), never from a `termsAccepted` that is merely "not loaded yet":
   * showing the terms again to someone who already accepted is the one outcome
   * to avoid. A read that fails answers `null`, which is not a refusal, so it
   * does not open them either.
   */
  useEffect(() => {
    if (!open) return;
    clearError();
    setAuthStage("checking");
    let cancelled = false;
    void fetchTelegramTermsAccepted().then((accepted) => {
      if (cancelled) return;
      setAuthStage(
        accepted === false
          ? "terms"
          : readIsTelegramConnected()
            ? "ready"
            : // Only stopped accounts: list them so Reconnect is one click away.
              readTelegramSessions().length > 0
              ? "select-session"
              : "phone",
      );
    });
    return () => {
      cancelled = true;
    };
  }, [open, clearError, setAuthStage]);

  const closeFlow = () => {
    onOpenChange(false);
    // A half-finished OTP flow shouldn't leave the shared store stuck mid-stage
    // for the chat panel; "ready"/"select-session" are valid resting states.
    if (authStage === "phone" || authStage === "otp" || authStage === "2fa") {
      setAuthStage(alreadyConnected ? "ready" : "select-session");
    }
  };

  const sessionName = (session: TelegramSessionItem) => {
    if (session.first_name) {
      return `${session.first_name}${session.last_name ? " " + session.last_name : ""}`;
    }
    if (session.username) return `@${session.username}`;
    return session.phone_number || "Telegram account";
  };

  if (!open) return null;

  return (
    <>
      {/* Terms render their own dialog; every other stage lives in ours. */}
      {authStage === "terms" ? (
        <TelegramTerms
          isOpen={open}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) closeFlow();
          }}
          isAccepting={isAcceptingTerms}
          onAccept={() => {
            // Consent is stored before the flow moves on: it is a PATCH of the
            // user's settings row, not a local flag.
            setIsAcceptingTerms(true);
            void acceptTerms()
              .then(() => setAuthStage("phone"))
              .catch((error: unknown) => {
                reportAuthStepFailure("accept-terms")(error);
                showApiErrorToast(error, "Could not save your acceptance. Please try again.");
              })
              .finally(() => setIsAcceptingTerms(false));
          }}
          onCancel={closeFlow}
        />
      ) : (
        <Dialog open onOpenChange={(nextOpen) => (!nextOpen ? closeFlow() : undefined)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Telegram</DialogTitle>
              <DialogDescription>
                {authStage === "ready" || authStage === "select-session"
                  ? "Your Telegram accounts. The one in use powers the chat panel."
                  : "Connect your Telegram account to message drivers and brokers from Rooler."}
              </DialogDescription>
            </DialogHeader>

            {authStage === "checking" && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="size-5 animate-spin text-label-tertiary" aria-label="Loading" />
              </div>
            )}

            {authStage === "phone" && (
              <TelegramPhoneInput
                onPhoneSubmit={(phone) => {
                  clearError();
                  return startAuth(phone).catch(reportAuthStepFailure("start-auth"));
                }}
                isLoading={isLoading}
              />
            )}

            {authStage === "otp" && (
              <TelegramOTP
                phoneNumber={phoneNumber}
                onOTPSubmit={(code) => {
                  clearError();
                  return verifyCode(code).catch(reportAuthStepFailure("verify-code"));
                }}
                onBack={() => setAuthStage("phone")}
                onResendCode={() => {
                  clearError();
                  return resendCode().catch(reportAuthStepFailure("resend-code"));
                }}
                isLoading={isLoading}
              />
            )}

            {authStage === "2fa" && (
              <Telegram2FA
                phoneNumber={phoneNumber}
                onPasswordSubmit={(password) => {
                  clearError();
                  return verify2FA(password).catch(reportAuthStepFailure("verify-2fa"));
                }}
                onBack={() => setAuthStage("otp")}
                isLoading={isLoading}
              />
            )}

            {(authStage === "ready" || authStage === "select-session") &&
              (sessions.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  <p className="text-sm text-muted-foreground">No accounts connected yet.</p>
                  <Button onClick={() => setAuthStage("phone")}>Connect account</Button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {sessions.map((session) => {
                    const isInUse = session.uuid === activeSession?.uuid;
                    const isRunning = session.is_active;
                    return (
                      <div
                        key={session.uuid}
                        className="flex items-center gap-3 rounded-lg border border-line p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-label">
                            {sessionName(session)}
                          </p>
                          <p className="truncate text-xs text-label-tertiary">
                            {session.phone_number}
                            {isInUse ? " · in use" : isRunning ? "" : " · disconnected"}
                          </p>
                        </div>
                        {!isInUse && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isLoading}
                            onClick={() =>
                              void activateSession(session.uuid).catch(
                                reportSessionFailure(
                                  "activate-session",
                                  isRunning
                                    ? "Could not switch to this Telegram account."
                                    : "Could not reconnect this Telegram account.",
                                ),
                              )
                            }
                          >
                            {isRunning ? "Use" : "Reconnect"}
                          </Button>
                        )}
                        {isRunning && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-status-red hover:text-status-red"
                            disabled={isLoading}
                            onClick={() => setDisconnectTarget(session)}
                          >
                            Disconnect
                          </Button>
                        )}
                      </div>
                    );
                  })}
                  <Button
                    variant="outline"
                    className="mt-1 self-start"
                    onClick={() => setAuthStage("phone")}
                  >
                    {isLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                    Connect another account
                  </Button>
                </div>
              ))}
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog
        open={disconnectTarget !== null}
        onOpenChange={(nextOpen) => (!nextOpen ? setDisconnectTarget(null) : undefined)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Telegram account?</AlertDialogTitle>
            <AlertDialogDescription>
              {disconnectTarget ? sessionName(disconnectTarget) : ""} stops syncing to Rooler until
              you reconnect it here. Your other accounts keep running, and chats stay in Telegram.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-status-red text-white hover:bg-status-red/90"
              onClick={() => {
                if (disconnectTarget) {
                  void disconnectSession(disconnectTarget.uuid).catch(
                    reportSessionFailure(
                      "disconnect-session",
                      "Could not disconnect this Telegram account.",
                    ),
                  );
                }
                setDisconnectTarget(null);
              }}
            >
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
