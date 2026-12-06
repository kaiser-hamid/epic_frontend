/**
 * Mirrors the backend `Modules\Shared\TestCatalog\Enums\TestType`. Values must match exactly.
 * The top of the catalog: Test Type › Department › Test Item.
 */
export const TestType = {
  Lab: "lab",
  Imaging: "imaging",
  BloodBank: "blood_bank",
  Dental: "dental",
  Outsourcing: "outsourcing",
} as const

export type TestType = (typeof TestType)[keyof typeof TestType]

export const testTypeLabels: Record<TestType, string> = {
  lab: "Lab (Pathology)",
  imaging: "Non-Lab (Imaging)",
  blood_bank: "Blood Bank",
  dental: "Dental",
  outsourcing: "Outsourcing",
}

/** Mirrors the backend `Modules\Shared\TestCatalog\Enums\DiscountGroup`: the discount table columns. */
export const DiscountGroup = {
  PathologyRegular: "pathology_regular",
  PathologySpecial: "pathology_special",
  Imaging: "imaging",
  CtMri: "ct_mri",
  Vaccination: "vaccination",
  Physiotherapy: "physiotherapy",
  Daycare: "daycare",
  BloodBank: "blood_bank",
  Outsourcing: "outsourcing",
} as const

export type DiscountGroup = (typeof DiscountGroup)[keyof typeof DiscountGroup]

/**
 * Mirrors the backend `Modules\Shared\TestCatalog\Enums\TestItemKind`: what an item is on a bill.
 * A `consumable` (needle, tube) is never picked from the lookup; Add Vacuette puts it on the bill.
 */
export const TestItemKind = {
  Exam: "exam",
  Consumable: "consumable",
  UrgentDelivery: "urgent_delivery",
  Service: "service",
} as const

export type TestItemKind = (typeof TestItemKind)[keyof typeof TestItemKind]
