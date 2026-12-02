import type {
  BillingStatus,
  InvoiceAction,
  PatientType,
  PatientTypeField,
  PaymentMethod,
  PaymentStatus,
} from "@/modules/shared/billing/enums"
import type { Patient } from "@/modules/shared/patient/types"
import type {
  DiscountGroup,
  TestType,
} from "@/modules/shared/test-catalog/enums"

/** Money fields are integer paisa. Percentages are plain numbers (25 = 25%). */

/** A discount policy's percent for one discount group (0 = not discounted), in table order. */
export type DiscountRate = {
  discount_group: DiscountGroup
  label: string
  discount_percent: number
}

export type InvoiceDiscount = {
  discount_policy_id: number
  /** Snapshot of the policy name when billed. */
  name: string
  /** Snapshot of the policy's rates when billed. */
  rates: DiscountRate[]
  amount: number
}

/**
 * `InvoiceItemResource`. `amount` is rate × quantity; `net_amount` is after the line discount.
 * `test_type`, `opens_record` and `discount_group` are the item's when billed.
 */
export type InvoiceItem = {
  id: number
  test_item_id: number
  test_type: TestType
  opens_record: boolean
  discount_group: DiscountGroup | null
  code?: string
  name?: string
  department_name?: string | null
  quantity: number
  rate: number
  amount: number
  /** Null when the bill has no discount policy. */
  discount_percent: number | null
  discount_amount: number
  net_amount: number
}

type ReferralDoctor = { id: number; name: string } & Record<string, unknown>

export type InvoiceReferral = {
  is_self_referral: boolean
  doctor?: ReferralDoctor | null
  second_doctor?: ReferralDoctor | null
  remark: string | null
  referred_by_staff?: { id: number; name: string } | null
}

/** Why, when and by whom a bill was cancelled. `cancelled_by` comes on the single bill only. */
export type InvoiceCancellation = {
  cancelled_at: string
  reason: string
  cancelled_by?: { id: number; name: string } | null
}

/**
 * `InvoiceResource`. `amount` is the payable: subtotal − discount + rounding (the payable drops
 * the paisa and rounds up to the next 10 taka). Relations are present on the detail and create
 * responses; list rows carry `patient` and `items` (the list asks for them). `test_types` lists
 * the distinct test types of the lines (a bill may mix them); sent with `items`. The patient
 * type's fields are null when the type doesn't use them.
 */
export type Invoice = {
  id: number
  invoice_no: string
  branch_id: number
  test_types?: TestType[]
  status: BillingStatus
  /** Null unless the bill was cancelled. */
  cancellation: InvoiceCancellation | null
  patient_type: { value: PatientType; label: string }
  hn_card_no: string | null
  /** The corporate, director or shareholder, sister concern or vendor (name as billed). */
  discount_reference: DiscountReference | null
  corporate_patient_id: string | null
  discount_employee?: {
    id: number
    employee_id: string | null
    name: string
  } | null
  discount_doctor?: { id: number; code: string; name: string } | null
  discount?: InvoiceDiscount | null
  subtotal_amount: number
  discount_amount: number
  /** Signed. */
  rounding_amount: number
  amount: number
  /** Paid so far: at the counter (cash), or as reported by the payment gateway (online). */
  paid_amount: number
  /** `amount` − `paid_amount`. */
  due_amount: number
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  /** The gateway's transaction number once an online payment arrived. */
  gateway_transaction_no: string | null
  /** The buttons the bill offers now, decided by the backend from its payment status. */
  allowed_actions: InvoiceAction[]
  billed_at: string
  /** When the reports will be ready; null only on bills saved before it was asked. */
  delivery_at: string | null
  patient?: Patient
  referral?: InvoiceReferral | null
  items?: InvoiceItem[]
  created_by?: { id: number; name: string }
  created_at: string | null
}

/**
 * `InvoiceQuoteResource`: the totals the server would bill, nothing saved. `test_types` lists
 * the distinct test types on the bill; `record_test_types` those whose module opens a record
 * (`blood_bank`: the bill needs "Care of"). `allows_due` is false when the bill must be paid in
 * full (Corporate).
 */
export type InvoiceQuote = {
  test_types: TestType[]
  record_test_types: TestType[]
  patient_type: PatientType
  allows_due: boolean
  discount_policy: { id: number; name: string; rates: DiscountRate[] } | null
  subtotal_amount: number
  discount_amount: number
  rounding_amount: number
  amount: number
  items: Omit<InvoiceItem, "id" | "code" | "name" | "department_name">[]
}

export type DiscountPolicy = {
  id: number
  code: string
  name: string
  rates: DiscountRate[]
}

/** `DiscountReferenceResource`: a lookup row of `GET /api/billing/discount-references/lookup`. */
export type DiscountReference = { code: string; name: string }

export type PatientTypeFieldOption = { field: PatientTypeField; label: string }

/**
 * `PatientTypeResource`: every patient type in dropdown order, the fields it needs (`fields`, all
 * required and labelled for the type; any other is refused), whether its bill may be left due, and
 * its active discount policies.
 */
export type PatientTypeOption = {
  value: PatientType
  label: string
  fields: PatientTypeFieldOption[]
  allows_due: boolean
  discount_policies: DiscountPolicy[]
}

/** Filters the backend allows on `GET /api/billing/invoices`. */
export type InvoiceFilters = {
  invoice_no?: string | null
  /** Patient name, phone or patient no (partial). */
  search?: string | null
  status?: BillingStatus | null
  /** Bills with at least one line of this test type. */
  test_type?: TestType | null
  patient_type?: PatientType | null
  /** `YYYY-MM-DD`, inclusive. */
  billed_from?: string | null
  billed_to?: string | null
  /** `awaiting_payment` finds the online bills not paid yet. */
  payment_status?: PaymentStatus | null
}

/** Sorts the backend allows. Column ids in the table use the same names. */
export const invoiceSortableColumns = ["billed_at", "invoice_no"] as const
