import { z } from "zod";
import { paymentMethodSchema } from "@/lib/order-payment";

export const checkoutSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(24),
  area: z.string().trim().min(2).max(120),
  block: z.string().trim().min(1).max(40),
  street: z.string().trim().min(1).max(160),
  house: z.string().trim().min(1).max(40),
  notes: z.string().trim().max(500).optional(),
  payment_method: paymentMethodSchema,
});

export type CheckoutPayload = z.infer<typeof checkoutSchema>;
