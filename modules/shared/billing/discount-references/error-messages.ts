/** Text for Marketing > Discount Beneficiaries error codes. Keys must match the backend `errorCode()` values. */
export const discountReferenceErrorMessages: Partial<Record<string, string>> = {
  DISCOUNT_REFERENCE_IN_USE:
    "This entry is on bills, or has checkup exam groups or employees, so it cannot be deleted. Deactivate it instead.",
}
