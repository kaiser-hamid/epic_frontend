/** Mirrors the backend `Modules\Shared\Billing\Enums\BillingStatus`. Values must match exactly. */
export const BillingStatus = {
  Active: "active",
  Cancelled: "cancelled",
} as const
export type BillingStatus = (typeof BillingStatus)[keyof typeof BillingStatus]

export const billingStatusLabels: Record<BillingStatus, string> = {
  active: "Active",
  cancelled: "Cancelled",
}

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\PatientType`. Values must match exactly.
 * Labels, fields and discount policies come from `GET /api/billing/patient-types`.
 */
export const PatientType = {
  General: "general",
  HnCard: "hn_card",
  Staff: "staff",
  Corporate: "corporate",
  Director: "director",
  Doctor: "doctor",
  SisterConcern: "sister_concern",
  Vendor: "vendor",
} as const
export type PatientType = (typeof PatientType)[keyof typeof PatientType]

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\PatientTypeField`: the bill fields only some
 * patient types use, each required by those types. The value is the request key.
 */
export const PatientTypeField = {
  HnCardNo: "hn_card_no",
  /** The corporate, director or shareholder, sister concern or vendor, picked from a lookup. */
  DiscountReference: "discount_reference_code",
  CorporatePatientId: "corporate_patient_id",
  /** Staff/Family/Relatives only: the staff member whose discount it is, not the cashier. */
  DiscountEmployee: "discount_employee_id",
  DiscountDoctor: "discount_doctor_id",
} as const
export type PatientTypeField =
  (typeof PatientTypeField)[keyof typeof PatientTypeField]
