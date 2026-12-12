export const ALLOWED_EMAILS = [
  "talupulayaswanth13@gmail.com",
  "talupulayaswanth17@gmail.com",
] as const;

const ALLOWED_EMAIL_SET = new Set<string>(ALLOWED_EMAILS);

export function normalizeEmail(email: string | null | undefined): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isWhitelistedEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length > 0 && ALLOWED_EMAIL_SET.has(normalized);
}
