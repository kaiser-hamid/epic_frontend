/** Text for barcode & label design error codes. Keys must match the backend `errorCode()` values. */
export const barcodeLabelErrorMessages: Partial<Record<string, string>> = {
  BARCODE_LABEL_IN_USE:
    "This design is used for printing and cannot be deleted.",
}
