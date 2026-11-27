"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { z } from "zod";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { startEmailOAuth, type EmailOAuthProvider } from "@/entities/email";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

const PROVIDER_LABEL: Record<EmailOAuthProvider, string> = {
  google: "Gmail",
  microsoft: "Outlook",
};

const connectSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

type ConnectValues = z.infer<typeof connectSchema>;

/**
 * Asks for the mailbox address before the Nylas OAuth redirect, so
 * Google/Microsoft pre-fill their consent screen with it (`login_hint`). On
 * submit the browser leaves for the provider's consent page; the flow lands
 * back on the page that opened this dialog.
 */
export function EmailConnectDialog({
  provider,
  onOpenChange,
}: {
  provider: EmailOAuthProvider | null;
  onOpenChange: (open: boolean) => void;
}) {
  // Latched separately from RHF's isSubmitting: `location.assign` returns
  // before the browser actually leaves, so the submit promise resolves and
  // isSubmitting drops while the redirect is still in flight — the button
  // would flick back to active. This flag stays up until the page unloads;
  // only a failure clears it.
  const [isRedirecting, setIsRedirecting] = useState(false);

  const form = useForm<ConnectValues>({
    resolver: zodResolver(connectSchema),
    defaultValues: { email: "" },
  });

  useEffect(() => {
    if (provider) {
      form.reset({ email: "" });
      setIsRedirecting(false);
    }
  }, [provider, form]);

  // Back from the consent page may restore this page from the bfcache with the
  // button still latched — the redirect is over.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsRedirecting(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  if (!provider) return null;

  const label = PROVIDER_LABEL[provider];

  const onSubmit = async (values: ConnectValues) => {
    setIsRedirecting(true);
    try {
      // Resolves only on failure — on success the browser navigates away.
      await startEmailOAuth({ provider, loginHint: values.email });
    } catch (error) {
      setIsRedirecting(false);
      showApiErrorToast(error, `Could not open the ${label} sign-in`);
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Connect {label}</DialogTitle>
          <DialogDescription>
            Enter the mailbox to connect — you&apos;ll sign in on the {label} consent page and come
            right back here.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email address</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      disabled={isRedirecting}
                      autoFocus
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={isRedirecting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isRedirecting}>
                {isRedirecting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" /> Opening…
                  </>
                ) : (
                  "Continue"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
