export function safeActionError(cause: unknown, publicMessage: string): Error {
  if (cause) {
    // Keep the technical detail in the server logs so it never reaches the customer.
    console.error("[action-error]", cause);
  }
  return new Error(publicMessage);
}
