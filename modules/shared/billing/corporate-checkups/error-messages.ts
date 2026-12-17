import { healthPackageErrorMessages } from "@/modules/shared/billing/health-packages/error-messages"

/** Corporate checkup error codes (backend `errorCode()` values). */
export const CorporateCheckupErrorCode = {
  EmployeeLocked: "CORPORATE_EMPLOYEE_LOCKED",
} as const

/** Text for Marketing > Corporate Checkups error codes (the group form's are the health package's). */
export const corporateCheckupErrorMessages: Partial<Record<string, string>> = {
  ...healthPackageErrorMessages,
  [CorporateCheckupErrorCode.EmployeeLocked]:
    "This employee has had their checkup billed, so they can't be changed or deleted until that bill is cancelled.",
}
