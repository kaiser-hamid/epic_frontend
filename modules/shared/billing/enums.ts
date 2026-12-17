/** Mirrors the backend `Modules\Shared\Billing\Enums\BillingStatus`. Values must match exactly. */
export const BillingStatus = {
  Active: "active",
  Cancelled: "cancelled",
} as const
export type BillingStatus = (typeof BillingStatus)[keyof typeof BillingStatus]

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\BillingItemStatus`: a bill line Exam Cancel
 * took off is `cancelled` (kept on the bill, out of its totals).
 */
export const BillingItemStatus = {
  Active: "active",
  Cancelled: "cancelled",
} as const
export type BillingItemStatus =
  (typeof BillingItemStatus)[keyof typeof BillingItemStatus]

export const billingStatusLabels: Record<BillingStatus, string> = {
  active: "Active",
  cancelled: "Cancelled",
}

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\PaymentMethod`: how a bill was paid when
 * saved. Cash is taken at the counter; Other Payment (bKash, card, …) names its provider and
 * transaction id. Either may leave a due.
 */
export const PaymentMethod = {
  Cash: "cash",
  Other: "other",
} as const
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod]

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  cash: "Cash",
  other: "Other Payment",
}

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\PaymentProvider`: who took an Other
 * Payment. Values must match exactly.
 */
export const PaymentProvider = {
  Bkash: "bkash",
  Nagad: "nagad",
  UcbCard: "ucb_card",
  PubaliCard: "pubali_card",
  CityCard: "city_card",
  PubaliBanglaQr: "pubali_bangla_qr",
} as const
export type PaymentProvider =
  (typeof PaymentProvider)[keyof typeof PaymentProvider]

export const paymentProviderLabels: Record<PaymentProvider, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  ucb_card: "UCB (CARD)",
  pubali_card: "Pubali Bank (CARD)",
  city_card: "City Bank (CARD)",
  pubali_bangla_qr: "Pubali Bank (Bangla QR)",
}

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\PaymentStatus`: `paid` when nothing is
 * owed, else `due`.
 */
export const PaymentStatus = {
  Paid: "paid",
  Due: "due",
} as const
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus]

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  paid: "Paid",
  due: "Due",
}

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\InvoiceAction`: the buttons a saved bill
 * offers (`allowed_actions`). The backend decides them; the UI only renders them.
 */
export const InvoiceAction = {
  Print: "print",
  Cancel: "cancel",
  /** The pending discount, for staff who may decide it (cash in-charge). */
  ApproveDiscount: "approve_discount",
  RejectDiscount: "reject_discount",
} as const
export type InvoiceAction = (typeof InvoiceAction)[keyof typeof InvoiceAction]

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
  LabToLab: "lab_to_lab",
  SpecialDoctor: "special_doctor",
  HospitalStaff: "hospital_staff",
  /** Internal: set only by Health Package Entry, never offered on New Invoice Entry. */
  HealthPackage: "health_package",
  /** Internal: set only by Corp. Pre-health Entry. */
  CorporateCheckup: "corporate_checkup",
} as const
export type PatientType = (typeof PatientType)[keyof typeof PatientType]

/** The backend labels of the patient types a bill may pick (not the internal package and checkup ones). */
export const patientTypeLabels: Record<
  Exclude<PatientType, "health_package" | "corporate_checkup">,
  string
> = {
  general: "General Patient",
  hn_card: "HN Card Patient",
  staff: "Staff/Family/Relatives",
  corporate: "Corporate Patient",
  director: "Director & Shareholder / Family / Relatives",
  doctor: "Doctors",
  sister_concern: "Epic Sister Concern",
  vendor: "Epic Vendors & Service Provider",
  lab_to_lab: "Lab to Lab",
  special_doctor: "Special Doctor & Medical Ward",
  hospital_staff: "Hospital Staff",
}

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\PatientTypeField`: the bill fields only some
 * patient types use, each required by those types. The value is the request key.
 */
export const PatientTypeField = {
  HnCardNo: "hn_card_no",
} as const
export type PatientTypeField =
  (typeof PatientTypeField)[keyof typeof PatientTypeField]

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\DiscountApproval`: who must approve a bill's
 * discount (one permission each). The bill saves with the discount pending.
 */
export const DiscountApproval = {
  Staff: "staff",
  SisterConcern: "sister_concern",
  Vendor: "vendor",
  Requested: "requested",
} as const
export type DiscountApproval =
  (typeof DiscountApproval)[keyof typeof DiscountApproval]

export const discountApprovalLabels: Record<DiscountApproval, string> = {
  staff: "Staff/Family/Relatives",
  sister_concern: "Epic Sister Concern",
  vendor: "Epic Vendors & Service Provider",
  requested: "Requested Discount",
}

/** Mirrors the backend `Modules\Shared\Billing\Enums\DiscountApprovalStatus`. Decisions are final. */
export const DiscountApprovalStatus = {
  NotRequired: "not_required",
  Pending: "pending",
  Approved: "approved",
  Rejected: "rejected",
} as const
export type DiscountApprovalStatus =
  (typeof DiscountApprovalStatus)[keyof typeof DiscountApprovalStatus]

export const discountApprovalStatusLabels: Record<
  DiscountApprovalStatus,
  string
> = {
  not_required: "No approval needed",
  pending: "Pending approval",
  approved: "Approved",
  rejected: "Rejected",
}
/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\DiscountReferenceType`: who a discount is
 * given for, picked on the bill and linked to it: a staff account, or an entry of a Marketing > Discount Beneficiaries
 * list (corporate, lab, vendor, sister concern, director or shareholder, special doctor
 * or medical ward). The field labels come with the policy.
 */
export const DiscountReferenceType = {
  Staff: "staff",
  Corporate: "corporate",
  Lab: "lab",
  Vendor: "vendor",
  SisterConcern: "sister_concern",
  DirectorShareholder: "director_shareholder",
  SpecialDoctorWard: "special_doctor_ward",
} as const
export type DiscountReferenceType =
  (typeof DiscountReferenceType)[keyof typeof DiscountReferenceType]

/** Mirrors the backend `DirectorShareholderKind`: what a Directors & Shareholders entry is. */
export const DirectorShareholderKind = {
  Director: "director",
  Shareholder: "shareholder",
} as const
export type DirectorShareholderKind =
  (typeof DirectorShareholderKind)[keyof typeof DirectorShareholderKind]

export const directorShareholderKindLabels: Record<
  DirectorShareholderKind,
  string
> = {
  director: "Director",
  shareholder: "Shareholder",
}

/**
 * Mirrors the backend `CorporateScope`: what a corporate is engaged for. `discount`: its
 * employees get the Corporate Patient discount on general bills; `pre_health_checkup`: it sends
 * its employees for a pre-health checkup (Marketing > Corporate Checkups); `both`.
 */
export const CorporateScope = {
  Discount: "discount",
  PreHealthCheckup: "pre_health_checkup",
  Both: "both",
} as const
export type CorporateScope =
  (typeof CorporateScope)[keyof typeof CorporateScope]

export const corporateScopeLabels: Record<CorporateScope, string> = {
  discount: "Discount",
  pre_health_checkup: "Pre-Health Checkup",
  both: "Discount & Pre-Health Checkup",
}

/** The scopes a company on the Corporate Checkups list may have (it must keep the checkup). */
export const checkupCorporateScopeLabels: Record<
  Exclude<CorporateScope, "discount">,
  string
> = {
  pre_health_checkup: corporateScopeLabels.pre_health_checkup,
  both: corporateScopeLabels.both,
}

/** Mirrors the backend `SpecialDoctorWardKind`: what a Special Doctors & Wards entry is. */
export const SpecialDoctorWardKind = {
  Doctor: "doctor",
  Ward: "ward",
} as const
export type SpecialDoctorWardKind =
  (typeof SpecialDoctorWardKind)[keyof typeof SpecialDoctorWardKind]

export const specialDoctorWardKindLabels: Record<
  SpecialDoctorWardKind,
  string
> = {
  doctor: "Special Doctor",
  ward: "Medical Ward",
}

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\DeliveryStatus`: how fast an exam line's
 * report is wanted. Only exam lines have one (Normal unless chosen); an Urgent line uses the
 * exam's urgent delivery hours and needs a matching urgent delivery item (DC050, DC100, DC150).
 */
export const DeliveryStatus = {
  Normal: "normal",
  Urgent: "urgent",
} as const
export type DeliveryStatus =
  (typeof DeliveryStatus)[keyof typeof DeliveryStatus]

export const deliveryStatusLabels: Record<DeliveryStatus, string> = {
  normal: "Normal",
  urgent: "Urgent",
}

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\InvoiceChangeKind`: what a post-order
 * change did to a bill (its history). Labels come with each change (`label`).
 */
export const InvoiceChangeKind = {
  OrderUpdated: "order_updated",
  OrderCancelled: "order_cancelled",
  ItemsCancelled: "items_cancelled",
  ItemsAdded: "items_added",
  DiscountChanged: "discount_changed",
  ReferralChanged: "referral_changed",
} as const
export type InvoiceChangeKind =
  (typeof InvoiceChangeKind)[keyof typeof InvoiceChangeKind]

/**
 * Mirrors the backend `Modules\Shared\Billing\Enums\BillingPaymentKind`: why money was received
 * on a bill (its payment ledger). Labels come with each payment (`label`).
 */
export const BillingPaymentKind = {
  Initial: "initial",
  DueCollection: "due_collection",
  /** Money paid back at the counter (Refund Only); its amount is positive and lowers the paid amount. */
  Refund: "refund",
} as const
export type BillingPaymentKind =
  (typeof BillingPaymentKind)[keyof typeof BillingPaymentKind]
