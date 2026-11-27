import { z } from "zod";

/**
 * One password rule set for every form that provisions a WorkOS user
 * (create-driver, reset-password, registration). Mirrors the checklist
 * rendered by the password field. WorkOS additionally scores passwords
 * with zxcvbn (guessability), so a trivially guessable password (e.g.
 * "Password1") can still be rejected server-side after these rules pass.
 */
export const passwordSchema = z
  .string()
  .min(1, "Password is required")
  .min(10, "At least 10 characters")
  .regex(/[0-9]/, "At least 1 number")
  .regex(/[a-z]/, "At least 1 lowercase letter")
  .regex(/[A-Z]/, "At least 1 uppercase letter");

/**
 * The same rules, but a blank password is allowed.
 *
 * `DriverCreate.password` is documented "omit to auto-generate one", so an
 * operator who does not want to invent a login can leave it empty and the
 * backend mints one. A typed password still has to satisfy every rule — a
 * half-set password would be rejected by WorkOS with nothing for the form to
 * point at. The mapper omits the field entirely when it is blank; sending `""`
 * is not the same as omitting it.
 */
export const optionalPasswordSchema = z
  .string()
  .refine((s) => s === "" || s.length >= 10, { message: "At least 10 characters" })
  .refine((s) => s === "" || /[0-9]/.test(s), { message: "At least 1 number" })
  .refine((s) => s === "" || /[a-z]/.test(s), { message: "At least 1 lowercase letter" })
  .refine((s) => s === "" || /[A-Z]/.test(s), { message: "At least 1 uppercase letter" });
