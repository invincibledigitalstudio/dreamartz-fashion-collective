import { z } from "zod";

const registrationReceipt = z.object({ accepted: z.literal(true), user_created: z.boolean() });
export const REGISTRATION_FAILURE = "We couldn't create your account. Please try again, or sign in if you already registered. If this continues, contact DREAMARTZ.";

/** Accept only the explicit success receipt returned by the registration service. */
export function registrationAccepted(data: unknown, error: unknown): boolean {
  return !error && registrationReceipt.safeParse(data).success;
}

export function safeRegistrationError(body: unknown): string {
  const parsed = z.object({ code: z.string(), message: z.string().optional() }).safeParse(body);
  if (parsed.success && parsed.data.code === "registration_unavailable") {
    return "Account creation is temporarily unavailable. Please try again later or contact DREAMARTZ.";
  }
  if (parsed.success && parsed.data.code === "email_request_limited") {
    return "The email request limit has been reached. Please wait before trying again.";
  }
  if (parsed.success && parsed.data.code === "ACCOUNT_CATEGORY_CANNOT_BE_CHANGED") {
    return "Please resubmit using the same account category as your earlier application.";
  }
  return REGISTRATION_FAILURE;
}

/** Approved members retain access. Pending members receive a 24-hour provisional window. */
export function pendingAccess(status: unknown, startedAt?: string | null, now = Date.now()) {
  const approved = status === "approved";
  const started = startedAt ? Date.parse(startedAt) : Number.NaN;
  const remainingMs = Number.isFinite(started) ? Math.max(0, started + 24 * 60 * 60 * 1000 - now) : 0;
  const provisional = status === "pending" && remainingMs > 0;
  const memberEnabled = approved || provisional;
  return {
    editOwnProfile: true,
    uploadOwnPhotosPrivately: true,
    publish: approved,
    chat: memberEnabled,
    react: memberEnabled,
    apply: memberEnabled,
    provisional,
    remainingMs,
  };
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
