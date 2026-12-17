import type { PatientType } from "@/modules/shared/billing/enums"
import type { DiscountRate } from "@/modules/shared/billing/invoices/types"

/**
 * A row of Marketing > Discount Policies (backend `DiscountPolicyResource`): its percent per
 * discount group (0 = not discounted, table order) and status, the only two things edited.
 * `is_custom`: no rates (the cashier types the discount on the bill). `is_default` marks General
 * Patient, which stays active.
 */
export type DiscountPolicy = {
  id: number
  code: string
  name: string
  patient_type: { value: PatientType; label: string }
  rates: DiscountRate[]
  is_custom: boolean
  is_active: boolean
  is_default: boolean
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/billing/discount-policies` (no sorts: table order). */
export type DiscountPolicyFilters = {
  /** Code or name (partial). */
  search?: string | null
  patient_type?: PatientType | null
  is_active?: boolean | null
}
