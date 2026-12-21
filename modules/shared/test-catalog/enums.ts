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

export const discountGroupLabels: Record<DiscountGroup, string> = {
  pathology_regular: "Pathology Regular",
  pathology_special: "Pathology Special",
  imaging: "Imaging",
  ct_mri: "MRI & CT Scan",
  vaccination: "Vaccination",
  physiotherapy: "Physiotherapy",
  daycare: "Daycare",
  blood_bank: "Blood Bank",
  outsourcing: "Outsourcing",
}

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

export const testItemKindLabels: Record<TestItemKind, string> = {
  exam: "Exam",
  consumable: "Consumable",
  urgent_delivery: "Urgent Delivery",
  service: "Service",
}

/**
 * Mirrors the backend `ModulesSharedTestCatalogEnumsDepartmentKind`: whether a department's items
 * open their test type module's record (`process`, e.g. a Blood Bank case) or are charges only.
 */
export const DepartmentKind = {
  Process: "process",
  Charge: "charge",
} as const

export type DepartmentKind =
  (typeof DepartmentKind)[keyof typeof DepartmentKind]

export const departmentKindLabels: Record<DepartmentKind, string> = {
  process: "Process",
  charge: "Charge",
}

/**
 * Mirrors the backend `NeedleRequirement`: whether an exam's sample takes a needle, and whether it
 * shares the needle of its collection time (one per bill and collection time).
 */
export const NeedleRequirement = {
  None: "none",
  Shared: "shared",
  Separate: "separate",
} as const

export type NeedleRequirement =
  (typeof NeedleRequirement)[keyof typeof NeedleRequirement]

export const needleRequirementLabels: Record<NeedleRequirement, string> = {
  none: "No needle",
  shared: "Shared needle",
  separate: "Separate needle",
}

/** Mirrors the backend `ConsumableRole`: what a consumable is used for. One active item per needle role. */
export const ConsumableRole = {
  Container: "container",
  Needle: "needle",
  ChildNeedle: "child_needle",
} as const

export type ConsumableRole =
  (typeof ConsumableRole)[keyof typeof ConsumableRole]

export const consumableRoleLabels: Record<ConsumableRole, string> = {
  container: "Container",
  needle: "Needle",
  child_needle: "Child Needle (Butterfly)",
}

/**
 * Mirrors the backend `ReportType`: how an exam's report is paged. `group` shares one page with
 * the bill's other exams of its report group (it then needs a group), `single` gets its own page,
 * `none` prints no report.
 */
export const ReportType = {
  Single: "single",
  Group: "group",
  None: "none",
} as const

export type ReportType = (typeof ReportType)[keyof typeof ReportType]

export const reportTypeLabels: Record<ReportType, string> = {
  single: "Single Report",
  group: "Group Report",
  none: "No Report",
}
