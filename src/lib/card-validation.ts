export type CardFieldValues = {
  holder: string;
  number: string;
  expiry: string;
  cvv: string;
};

export type CardFieldName = keyof CardFieldValues;

export type CardFieldErrors = Partial<Record<CardFieldName, string>>;

export type CardMethod = "knet" | "card";

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCardNumber(value: string): string {
  return digitsOnly(value)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function formatExpiry(value: string): string {
  const digits = digitsOnly(value).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function formatCvv(value: string, maxLength = 4): string {
  return digitsOnly(value).slice(0, maxLength);
}

export function luhnCheck(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits.slice(i, i + 1));
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

export function expiryIsValid(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length !== 4) return false;
  const month = Number(digits.slice(0, 2));
  const year = 2000 + Number(digits.slice(2));
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const endOfMonth = new Date(year, month, 1);
  return endOfMonth > now;
}

export function validateCardFields(
  values: CardFieldValues,
  t: (ar: string, en: string) => string,
  method: CardMethod = "card",
): CardFieldErrors {
  const errors: CardFieldErrors = {};
  const required = t("هذا الحقل مطلوب.", "This field is required.");

  const holder = values.holder.trim();
  if (!holder) errors.holder = required;
  else if (holder.length < 3) errors.holder = t("أدخل 3 أحرف على الأقل.", "Enter at least 3 characters.");

  const number = digitsOnly(values.number);
  if (!number) errors.number = required;
  else if (!luhnCheck(number)) errors.number = t("رقم البطاقة غير صالح.", "That card number is not valid.");

  const expiry = values.expiry.trim();
  if (!expiry) errors.expiry = required;
  else if (!expiryIsValid(expiry)) errors.expiry = t("تاريخ انتهاء البطاقة غير صالح.", "That card expiry date is not valid.");

  const cvv = digitsOnly(String(values.cvv ?? ""));
  const cvvDigits = method === "knet" ? 4 : 3;
  if (!cvv) errors.cvv = required;
  else if (cvv.length !== cvvDigits) errors.cvv = method === "knet"
    ? t("الرقم السري لكي نت يجب أن يتكون من 4 أرقام.", "Enter the 4 digit KNET PIN.")
    : t("رمز التحقق يجب أن يتكون من 3 أرقام.", "Enter the 3 digit security code.");

  return errors;
}
