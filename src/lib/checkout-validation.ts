export function hasDeliveryDetails(draft: {
  customer_name: string; phone: string; area: string; block: string; street: string; house: string;
}): boolean {
  return draft.customer_name.trim().length >= 2 && draft.phone.trim().length >= 8
    && Boolean(draft.area.trim() && draft.block.trim() && draft.street.trim() && draft.house.trim());
}