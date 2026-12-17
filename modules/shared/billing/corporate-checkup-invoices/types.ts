import type {
  CheckupGroup,
  CorporateEmployee,
} from "@/modules/shared/billing/corporate-checkups/types"

/** A company Corp. Pre-health Entry offers (backend `CheckupCompanyOptionResource`). */
export type CheckupCompanyOption = {
  id: number
  code: string
  name: string
  /** Printed as the patient's address on the company's checkup bills. */
  address: string | null
}

/**
 * A picked employee as the bill shows them (backend `CheckupEmployeeResource` with its company):
 * their details, the company's `address` (the patient's address on the bill) and their full exam
 * group with today's rates and totals. `checkup` is their live checkup bill, null until billed.
 */
export type CheckupEmployee = Omit<CorporateEmployee, "group"> & {
  corporate: { id: number; code: string; name: string }
  address: string | null
  group: CheckupGroup
}
