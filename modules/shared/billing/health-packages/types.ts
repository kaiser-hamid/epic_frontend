import type { TestItem } from "@/modules/shared/test-catalog/types"

/** Mirrors the backend `HealthPackageGender`: who a package is for. Values must match exactly. */
export const HealthPackageGender = {
  Male: "male",
  Female: "female",
  Both: "both",
} as const

export type HealthPackageGender =
  (typeof HealthPackageGender)[keyof typeof HealthPackageGender]

export const healthPackageGenderLabels: Record<HealthPackageGender, string> = {
  male: "Male",
  female: "Female",
  both: "Both",
}

/**
 * An exam, needle or tube of a health package: the catalog item (as the test lookup gives it)
 * plus its `quantity` and `amount` (today's rate × quantity, paisa). `is_active` false: the item
 * was deactivated in the catalog, which keeps the package off bills until it is taken out.
 */
export type HealthPackageLine = TestItem & {
  quantity: number
  amount: number
  is_active: boolean
}

/**
 * A package's money at today's rates, paisa: `exam_amount` + `consumable_amount` =
 * `total_amount`; the patient pays `package_price`, the rest is `discount_amount` (null while no
 * price is typed). Only the price is fixed: a catalog rate change moves the total and the
 * discount. `is_priced_above_total`: the items cost less than the price today.
 */
export type HealthPackageTotals = {
  exam_amount: number
  consumable_amount: number
  total_amount: number
  package_price: number | null
  discount_amount: number | null
  is_priced_above_total: boolean
}

/**
 * A health package (backend `HealthPackageResource`), set up for every branch, for men, women or
 * both (`gender`). `items`: the
 * exams first, then the needle and tubes. `is_billable`: active, every item still active and the
 * price not above the total, so it is offered on the Health Package Entry bill.
 */
export type HealthPackage = {
  id: number
  name: string
  gender: HealthPackageGender
  package_price: number
  delivery_hours: number
  is_active: boolean
  is_billable: boolean
  items: HealthPackageLine[]
  totals: HealthPackageTotals
  created_at: string
  updated_at: string
}

/** The package form's live totals (`POST billing/health-packages/quote`). */
export type HealthPackageQuote = {
  items: HealthPackageLine[]
  totals: HealthPackageTotals
}

export type HealthPackageFilters = {
  search?: string | null
  is_active?: boolean | null
  gender?: HealthPackageGender | null
}

export const healthPackageSortableColumns = [
  "name",
  "package_price",
  "created_at",
] as const
