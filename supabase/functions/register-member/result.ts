/** Privacy-safe response contract; never pass provider messages to the browser. */
export function signupResult(user: { id: string; identities?: unknown[] } | null, error: { code?: string; status?: number } | null) {
  if (error || !user || (Array.isArray(user.identities) && user.identities.length === 0)) {
    const limited = error?.status === 429;
    return { status: limited ? 429 : 400, body: { accepted: false, user_created: false, code: limited ? "email_request_limited" : "signup_failed", error: "We couldn't create your account. Please try again or sign in if you already registered." } };
  }
  return { status: 200, body: { accepted: true, user_created: true, message: "Account created. Confirmation-email request accepted; inbox delivery is not confirmed." } };
}