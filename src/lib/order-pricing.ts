export const FREE_DELIVERY_THRESHOLD_FILS = 20_000;
export const STANDARD_DELIVERY_FILS = 1_000;

export function calculateDeliveryFils(subtotalFils: number): number {
  if (subtotalFils <= 0 || subtotalFils >= FREE_DELIVERY_THRESHOLD_FILS) return 0;
  return STANDARD_DELIVERY_FILS;
}
