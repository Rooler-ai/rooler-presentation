import { z } from "zod";

/**
 * Administration › General › Telegram — "Connect the company bot": the token
 * BotFather gives (`CustomBotCreate.token`, 10–100 characters, never returned).
 * Telegram tokens look like `123456789:AA…`; the backend checks it with Telegram.
 */
export const telegramCustomBotFormSchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, "Paste the token from BotFather.")
    .min(10, "This doesn't look like a BotFather token.")
    .max(100, "This doesn't look like a BotFather token.")
    .regex(/^\d+:[\w-]+$/, "This doesn't look like a BotFather token."),
});

export type TelegramCustomBotFormValues = z.infer<typeof telegramCustomBotFormSchema>;
