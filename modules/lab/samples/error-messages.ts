import { ErrorCode, errorMessage, isApiError } from "@/lib/api-error"

/** Sample collection error codes (`modules/Lab/Exceptions` `errorCode()` values). */
export const LabSampleErrorCode = {
  LabOrderNotFound: "LAB_ORDER_NOT_FOUND",
  LabOrderCancelled: "LAB_ORDER_CANCELLED",
  LabSampleNotInOrder: "LAB_SAMPLE_NOT_IN_ORDER",
  LabSampleNotPending: "LAB_SAMPLE_NOT_PENDING",
  LabSampleNotCollected: "LAB_SAMPLE_NOT_COLLECTED",
  LabTestNotInOrder: "LAB_TEST_NOT_IN_ORDER",
  LabSplitLeavesNoTest: "LAB_SPLIT_LEAVES_NO_TEST",
  LabNumbersExhausted: "LAB_NUMBERS_EXHAUSTED",
} as const

/** Text for sample collection error codes. */
export const labSampleErrorMessages: Partial<Record<string, string>> = {
  [LabSampleErrorCode.LabOrderNotFound]:
    "No lab tubes found for this invoice or Lab No in this branch.",
  [LabSampleErrorCode.LabOrderCancelled]:
    "The lab tests of this bill are cancelled.",
  [LabSampleErrorCode.LabSampleNotInOrder]:
    "A tube is no longer on this bill. The screen has been refreshed.",
  [LabSampleErrorCode.LabSampleNotPending]:
    "A tube was already collected. The screen has been refreshed.",
  [LabSampleErrorCode.LabSampleNotCollected]:
    "Collect the tube first, then print its label.",
  [LabSampleErrorCode.LabTestNotInOrder]:
    "An exam is no longer on this bill. The screen has been refreshed.",
  [LabSampleErrorCode.LabSplitLeavesNoTest]:
    "Leave at least one exam in the tube.",
  [LabSampleErrorCode.LabNumbersExhausted]:
    "No Lab No is left for today. Contact IT.",
  [ErrorCode.NotFound]: "This tube was not found.",
  [ErrorCode.ReprintReasonRequired]: "Enter a reason to reprint the label.",
  INVALID_QUERY: "This list filter is not supported.",
}

/**
 * Toast text for a sample action. Body validation errors here have no form field to sit
 * under, so the server's first field message is shown instead of the generic one.
 */
export function labSampleErrorText(error: unknown): string {
  if (isApiError(error) && error.isValidation) {
    const first = Object.values(error.errors)[0]?.[0]
    if (first) {
      return first
    }
  }
  return errorMessage(error, labSampleErrorMessages)
}
