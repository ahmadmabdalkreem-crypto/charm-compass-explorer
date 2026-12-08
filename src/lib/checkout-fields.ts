export type CheckoutFieldValues = {
  name: string;
  phone: string;
  area: string;
  block: string;
  street: string;
  house: string;
};

export type CheckoutFieldName = keyof CheckoutFieldValues;

export type CheckoutFieldErrors = Partial<Record<CheckoutFieldName, string>>;

const RULES: Record<CheckoutFieldName, { min: number; max: number }> = {
  name: { min: 2, max: 120 },
  phone: { min: 8, max: 24 },
  area: { min: 2, max: 120 },
  block: { min: 1, max: 40 },
  street: { min: 1, max: 160 },
  house: { min: 1, max: 40 },
};

export const CHECKOUT_REQUIRED_FIELDS: CheckoutFieldName[] = [
  "name",
  "phone",
  "area",
  "block",
  "street",
  "house",
];

export function checkoutValuesFromForm(form: HTMLFormElement): CheckoutFieldValues {
  const data = new FormData(form);
  const read = (key: CheckoutFieldName) => String(data.get(key) ?? "");
  return {
    name: read("name"),
    phone: read("phone"),
    area: read("area"),
    block: read("block"),
    street: read("street"),
    house: read("house"),
  };
}

export function validateCheckoutFields(
  values: CheckoutFieldValues,
  t: (ar: string, en: string) => string,
): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {};
  for (const field of CHECKOUT_REQUIRED_FIELDS) {
    const value = values[field].trim();
    const { min, max } = RULES[field];
    if (!value) {
      errors[field] = t("هذا الحقل مطلوب.", "This field is required.");
    } else if (value.length < min) {
      errors[field] = t(`أدخل ${min} أحرف على الأقل.`, `Enter at least ${min} characters.`);
    } else if (value.length > max) {
      errors[field] = t(`الحد الأقصى ${max} حرفًا.`, `At most ${max} characters.`);
    }
  }
  return errors;
}

export function focusFirstCheckoutError(
  form: HTMLFormElement,
  errors: CheckoutFieldErrors,
): void {
  for (const field of CHECKOUT_REQUIRED_FIELDS) {
    if (!errors[field]) continue;
    const control = form.elements.namedItem(field);
    if (control instanceof HTMLElement) {
      control.focus();
      return;
    }
  }
}
