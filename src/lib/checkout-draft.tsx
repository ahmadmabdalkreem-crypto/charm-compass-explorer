import { createContext, useContext, useState, type ReactNode } from "react";

export type CheckoutDraft = {
  customer_name: string;
  phone: string;
  area: string;
  block: string;
  street: string;
  house: string;
  notes: string;
};

const CheckoutDraftContext = createContext<{
  draft: CheckoutDraft | null;
  setDraft: (draft: CheckoutDraft | null) => void;
}>({ draft: null, setDraft: () => {} });

export function CheckoutDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  return <CheckoutDraftContext.Provider value={{ draft, setDraft }}>{children}</CheckoutDraftContext.Provider>;
}

export function useCheckoutDraft() {
  return useContext(CheckoutDraftContext);
}
