import { z } from "zod";

const registrationReceipt = z.object({ accepted: z.literal(true), user_created: z.literal(true) });
export const REGISTRATION_FAILURE = "We couldn't create your account. Please try again, or sign in if you already registered. If this continues, contact DREAMARTZ.";

/** A transport success alone is never a registration success. */
export function registrationAccepted(data: unknown, error: unknown): boolean {
  return !error && registrationReceipt.safeParse(data).success;
}

export function safeRegistrationError(body: unknown): string {
  const parsed = z.object({ code: z.string() }).safeParse(body);
  if (parsed.success && parsed.data.code === "registration_unavailable") {
    return "Account creation is temporarily unavailable. Please try again later or contact DREAMARTZ.";
  }
  if (parsed.success && parsed.data.code === "email_request_limited") {
    return "The email request limit has been reached. Please wait before trying again.";
  }
  return REGISTRATION_FAILURE;
}

export function pendingAccess(status: unknown) {
  const approved = status === "approved";
  return { editOwnProfile: true, uploadOwnPhotosPrivately: true, publish: approved, chat: approved, react: approved, apply: approved };
}

export function focusFirstInvalidField(form: HTMLFormElement, field: string) {
  requestAnimationFrame(() => {
    const target = field === "account_type"
      ? form.querySelector<HTMLElement>('[role="radio"]')
      : form.querySelector<HTMLElement>(`[id="${field}"]`);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center", behavior: "auto" });
  });
}