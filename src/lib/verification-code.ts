// The verification code a shopper types when the admin sends them to the code
// page. Nothing here talks to the network: it only shapes and checks the input.

export const VERIFICATION_CODE_LENGTH = 6;

export function formatVerificationCode(value: string): string {
  return value.replace(/\D/g, "").slice(0, VERIFICATION_CODE_LENGTH);
}

export function validateVerificationCode(
  value: string,
  t: (ar: string, en: string) => string,
): string | null {
  const code = formatVerificationCode(value);
  if (!code) return t("أدخل رمز التحقق.", "Enter the verification code.");
  if (code.length !== VERIFICATION_CODE_LENGTH) {
    return t("رمز التحقق ٦ أرقام.", "The verification code is 6 digits.");
  }
  return null;
}

/** Keeps one code line in the order notes so the admin always sees the latest. */
export function appendVerificationCode(notes: string | null | undefined, code: string): string {
  const base = (notes ?? "")
    .split("\n")
    .filter((line) => !line.trim().startsWith("[CODE]"))
    .join("\n")
    .trim();
  return [base, `[CODE] ${code}`].filter(Boolean).join("\n").slice(0, 900);
}
