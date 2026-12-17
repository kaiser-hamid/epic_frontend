import type { CorporateScope } from "@/modules/shared/billing/enums"
import type {
  HealthPackageLine,
  HealthPackageTotals,
} from "@/modules/shared/billing/health-packages/types"
import type { BloodGroup, Gender } from "@/modules/shared/patient/enums"

/**
 * A company on Marketing > Corporate Checkups (backend `CorporateCheckupCompanyResource`): a
 * corporate whose `scope` includes the pre-health checkup. The counts come with the list and the
 * company page: its exam groups, its employees, and how many of them had their checkup (a live
 * checkup bill).
 */
export type CheckupCompany = {
  id: number
  code: string
  name: string
  address: string | null
  phone: string | null
  scope: { value: CorporateScope; label: string }
  is_active: boolean
  groups_count?: number
  employees_count?: number
  checked_up_count?: number
  created_at: string | null
  updated_at: string | null
}

export type CheckupCompanyFilters = {
  /** Code, name or phone (partial). */
  search?: string | null
  is_active?: boolean | null
}

export const checkupCompanySortableColumns = ["code", "name"] as const

/**
 * A company's checkup exam group (backend `CorporateCheckupGroupResource`), shaped like a health
 * package without its gender: the exams and their needle and tubes, the fixed price the company
 * is billed (`package_price`, paisa) and the delivery hours. `is_billable`: active, every item
 * still active and the price not above today's total, so its employees can be billed.
 */
export type CheckupGroup = {
  id: number
  corporate_id: number
  name: string
  package_price: number
  delivery_hours: number
  is_active: boolean
  is_billable: boolean
  employees_count?: number
  items: HealthPackageLine[]
  totals: HealthPackageTotals
  created_at: string
  updated_at: string
}

export type CheckupGroupFilters = {
  is_active?: boolean | null
}

/**
 * An employee on a company's checkup list (backend `CorporateEmployeeResource`). `checkup`: their
 * live checkup bill, null until billed (a cancelled bill frees them). `is_locked`: that bill
 * keeps them from being deleted until it is cancelled (they can still be edited).
 */
export type CorporateEmployee = {
  id: number
  corporate_id: number
  employee_code: string
  name: string
  phone: string
  gender: Gender
  age_years: number | null
  date_of_birth: string
  age_label: string
  designation: string
  blood_group: BloodGroup | null
  national_id: string | null
  is_active: boolean
  group: { id: number; name: string; is_active: boolean }
  checkup: { billing_id: number; invoice_no: string; billed_at: string } | null
  is_locked: boolean
  created_at: string | null
  updated_at: string | null
}

/** The employee list's Checkup filter: billed or not yet. */
export const CheckupState = {
  Done: "done",
  Pending: "pending",
} as const
export type CheckupState = (typeof CheckupState)[keyof typeof CheckupState]

export const checkupStateLabels: Record<CheckupState, string> = {
  done: "Checkup done",
  pending: "Not yet",
}

export type CorporateEmployeeFilters = {
  /** Employee ID, name or phone (partial). */
  search?: string | null
  /** An exam group's id. */
  group?: number | null
  is_active?: boolean | null
  checkup?: CheckupState | null
}

export const corporateEmployeeSortableColumns = [
  "employee_code",
  "name",
] as const
