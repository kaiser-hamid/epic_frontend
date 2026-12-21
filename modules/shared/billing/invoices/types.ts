import type {
  BillingItemStatus,
  BillingStatus,
  DeliveryStatus,
  DiscountApproval,
  DiscountApprovalStatus,
  DiscountReferenceType,
  InvoiceAction,
  BillingPaymentKind,
  InvoiceChangeKind,
  PatientType,
  PatientTypeField,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
} from "@/modules/shared/billing/enums"
import type { Patient } from "@/modules/shared/patient/types"
import type { Staff } from "@/modules/shared/staff/types"
import type {
  DiscountGroup,
  TestItemKind,
  TestType,
} from "@/modules/shared/test-catalog/enums"

/** Money fields are integer paisa. Percentages are plain numbers (25 = 25%). */

/** A discount policy's percent for one discount group (0 = not discounted), in table order. */
export type DiscountRate = {
  discount_group: DiscountGroup
  label: string
  discount_percent: number
}

/** A policy's reference type with the labels of its code and name fields. */
export type DiscountReferenceOption = {
  type: DiscountReferenceType
  code_label: string
  name_label: string
}

/**
 * `DiscountReferenceResource`: a record a discount can be given for (a staff account, or
 * an entry of a Marketing > Discount Beneficiaries list), from `GET /api/billing/discount-references/lookup`; `id` is sent as
 * `discount_reference_id`.
 */
export type DiscountReference = { id: number; code: string; name: string }

/**
 * `BillingDiscountResource`: the discount policy the bill applied. `amount` is its part of the
 * bill's discount now in force; `requested_amount` what the cashier saved. A discount needing an
 * `approval` is `pending` until the cash in-charge approves (perhaps another amount) or rejects it;
 * `decided_by` is sent on the single bill and the approvals list.
 */
export type InvoiceDiscount = {
  discount_policy_id: number
  /** Snapshot of the policy name when billed. */
  name: string
  /** Snapshot of the policy's rates when billed. */
  rates: DiscountRate[]
  /** The percent the cashier typed on a custom discount; null otherwise. */
  custom_percent: number | null
  amount: number
  /** The record the discount was given for, its code and name as billed. */
  reference: (DiscountReferenceOption & { code: string; name: string }) | null
  approval: DiscountApproval | null
  approval_status: DiscountApprovalStatus
  requested_amount: number
  approved_amount: number | null
  decided_by?: { id: number; name: string } | null
  decided_at: string | null
  decision_remark: string | null
}

/**
 * `InvoiceItemResource`. `amount` is rate × quantity; `net_amount` is after the line discount.
 * `test_type`, `kind`, `opens_record`, `discount_group` and `discount_not_allowed` are the
 * item's when billed. Exam lines have a `delivery_status` and, when the exam has delivery hours,
 * a `delivery_at`; other lines have neither. `shows_delivery_time`: the line is ready after the
 * bill's delivery time.
 */
export type InvoiceItem = {
  id: number
  test_item_id: number
  test_type: TestType
  kind: TestItemKind
  opens_record: boolean
  discount_group: DiscountGroup | null
  discount_not_allowed: boolean
  delivery_status: DeliveryStatus | null
  delivery_at: string | null
  shows_delivery_time: boolean
  code?: string
  /** What screens show: the bill's proxy name for the exam when set, else the catalog name. */
  name?: string
  /** The exam's own name in the catalog (bill prints and the payment gateway use it). */
  catalog_name?: string
  /** This bill's display name for the exam (Order Update); null when none. Never printed. */
  proxy_name?: string | null
  department_name?: string | null
  quantity: number
  rate: number
  amount: number
  /** Null when the bill has no discount policy. */
  discount_percent: number | null
  discount_amount: number
  /** Its share of the extra discount given on top of the policy (Post Order Discount); part of `discount_amount`. */
  extra_discount_amount?: number
  net_amount: number
  /** `cancelled` once Exam Cancel took the line off; it stays listed, out of the totals. */
  status: BillingItemStatus
  /** When and why the line was cancelled; null on an active line. */
  /** The Exam Add that put the line on the bill; null for the bill's own lines. */
  added_in_change_id: number | null
  cancellation: { cancelled_at: string; reason: string | null } | null
}

type ReferralDoctor = { id: number; name: string } & Record<string, unknown>

export type InvoiceReferral = {
  is_self_referral: boolean
  doctor?: ReferralDoctor | null
  second_doctor?: ReferralDoctor | null
  referred_by_staff?: Staff | null
}

/**
 * `BillingPaymentResource`: one amount received on the bill (the payment ledger; `paid_amount` is
 * their sum). An Other Payment names its `provider` and `transaction_id`; both null on cash.
 */
export type InvoicePayment = {
  id: number
  kind: BillingPaymentKind
  label: string
  method: PaymentMethod
  provider: PaymentProvider | null
  provider_label: string | null
  transaction_id: string | null
  amount: number
  remarks: string | null
  received_by?: { id: number; name: string } | null
  received_at: string
}

/** Old and new values of the fields an Order Update changed (only those). */
export type InvoiceChangeValues = {
  remarks?: string | null
  referred_by_staff_id?: number | null
  items?: { id: number; catalog_name: string; proxy_name: string | null }[]
  /** Order Cancel: `active` → `cancelled`. */
  status?: BillingStatus
  /** Order Cancel, Exam Cancel: what the patient is owed back, before and after. */
  refund_due_amount?: number
  /** Exam Cancel: the bill's totals and due, before and after. */
  subtotal_amount?: number
  discount_amount?: number
  amount?: number
  due_amount?: number
  /** Referral Change: self referral and the doctors, before and after. */
  is_self_referral?: boolean
  doctor?: { id: number; code: string; name: string } | null
  second_doctor?: { id: number; code: string; name: string } | null
  /** Post Order Discount: the extra discount on top of the policy, before and after. */
  extra_discount_amount?: number
  /** Post Order Discount (`new` only): the % typed, in basis points; null for an amount. */
  extra_discount_rate_bp?: number | null
  /** Exam Add (`new` only): what was paid with it, in cash or by Other Payment. */
  paid_now?: number
  /** Exam Add (`new` only): the lines added, with the net each was billed. */
  added_items?: {
    id: number
    code: string
    name: string
    net_amount: number
  }[]
  /** Exam Cancel (`new` only): the lines taken off, with the net each had. */
  cancelled_items?: {
    id: number
    code: string
    name: string
    net_amount: number
  }[]
}

/**
 * `BillingChangeResource`: one post-order change of the bill, newest first on the bill
 * (`changes`, sent by the post-order lookup and saves). `created_by` is the user who made it.
 */
export type InvoiceChange = {
  id: number
  kind: InvoiceChangeKind
  label: string
  reason: string | null
  details: { old: InvoiceChangeValues; new: InvoiceChangeValues }
  created_by?: { id: number; name: string }
  created_at: string
  /** An Exam Add whose new lines' discount needed approval; null otherwise. */
  approval: {
    status: DiscountApprovalStatus
    requested_amount: number | null
    approved_amount: number | null
    decided_by?: { id: number; name: string } | null
    decided_at: string | null
    decision_remark: string | null
  } | null
}

/** Why, when and by whom a bill was cancelled. `cancelled_by` comes on the single bill only. */
export type InvoiceCancellation = {
  cancelled_at: string
  reason: string
  cancelled_by?: { id: number; name: string } | null
}

/**
 * `InvoiceResource`. `amount` is the payable: subtotal − discount (floored to 10 taka; the
 * cut-off is part of the line discounts). Relations are present on the detail and create
 * responses; list rows carry `patient`, `items` and `discount`. `test_types` lists the distinct
 * test types of the lines (a bill may mix them); sent with `items`. The patient type's fields are
 * null when the type doesn't use them.
 */
export type Invoice = {
  id: number
  invoice_no: string
  branch_id: number
  test_types?: TestType[]
  status: BillingStatus
  /**
   * Test types with a test already taken (a Blood Bank case open, a lab tube collected). Sent for an
   * active single bill; null otherwise.
   */
  taken_test_types?: TestType[] | null
  /**
   * The lines already taken, which can't be cancelled: every Blood Bank line once its case is open,
   * and each lab exam whose tube is collected. Sent with `taken_test_types`.
   */
  taken_item_ids?: number[] | null
  /** Exam Add's response only: the change just saved, to print. */
  added_change_id?: number
  /** Post Order Discount's response only: the change just saved, to print. */
  discount_change_id?: number
  /** Null unless the bill was cancelled. */
  cancellation: InvoiceCancellation | null
  patient_type: { value: PatientType; label: string }
  hn_card_no: string | null
  /**
   * The package a Health Package Entry bill sold (its name as billed), else null. Such a bill's
   * exams and price are fixed: Exam Add, Exam Cancel and Post Order Discount refuse it.
   */
  health_package?: { id: number; name: string } | null
  /**
   * The company a Corp. Pre-health Entry bill is charged to (its name as billed) and the employee
   * checked up, else null. Such a bill is all due to the company, and its exams and price are
   * fixed: Exam Add, Exam Cancel, Post Order Discount and Due Collection refuse it.
   */
  corporate_checkup?: {
    corporate_id: number
    corporate_name: string
    corporate_employee_id: number
  } | null
  /** The cashier's free-text note. */
  remarks: string | null
  /** The prescription photos' URLs in the order taken (single bill only); empty on old bills. */
  document_urls?: string[]
  discount?: InvoiceDiscount | null
  /**
   * While the discount waits for approval (with `items`): `base_amount`, the tests a typed % is
   * a share of, and `max_amount`, the largest discount the in-charge may approve.
   */
  discount_limits?: { base_amount: number; max_amount: number }
  subtotal_amount: number
  discount_amount: number
  /**
   * The extra discount given on top of the policy (Post Order Discount), part of `discount_amount`;
   * sent with `items`.
   */
  extra_discount_amount?: number
  amount: number
  /** Paid so far. */
  paid_amount: number
  /** `amount` − `paid_amount`, never below 0; 0 on a cancelled bill. */
  due_amount: number
  /** What the patient is owed back: everything paid on a cancelled bill (Order Cancel), less refunds. */
  refund_due_amount: number
  /** What Refund Only paid back; sent with `payments`. */
  refunded_amount?: number
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  /**
   * The buttons the bill offers now, decided by the backend from its payment status (and, for
   * the discount, the user's approval permission).
   */
  allowed_actions: InvoiceAction[]
  billed_at: string
  /** When the reports will be ready; null only on bills saved before it was asked. */
  delivery_at: string | null
  patient?: Patient
  referral?: InvoiceReferral | null
  items?: InvoiceItem[]
  /** The bill's post-order changes, newest first; sent by the post-order lookup and saves. */
  changes?: InvoiceChange[]
  /** The payment ledger, oldest first; sent by the post-order lookup and saves. */
  payments?: InvoicePayment[]
  created_by?: { id: number; name: string }
  created_at: string | null
}

/**
 * `InvoiceQuoteResource`: the totals the server would bill, nothing saved. `test_types` lists
 * the distinct test types on the bill; `record_test_types` those whose module opens a record
 * (`blood_bank`: the bill needs "Care of"). `allows_due` is false when the bill must be paid in
 * full (Corporate). `custom_discount` gives a typed discount as both amount and percent of
 * `base_amount` (the tests it covers), so the form fills the other field; null until one is typed.
 */
export type InvoiceQuote = {
  test_types: TestType[]
  record_test_types: TestType[]
  patient_type: PatientType
  allows_due: boolean
  discount_policy: {
    id: number
    name: string
    rates: DiscountRate[]
    is_custom: boolean
    requires_approval: boolean
  } | null
  custom_discount: {
    amount: number
    percent: number
    base_amount: number
  } | null
  subtotal_amount: number
  discount_amount: number
  amount: number
  /** The bill's delivery time: the one sent, else the earliest exam line's; null when none. */
  delivery_at: string | null
  default_delivery_at: string | null
  /** What saving would refuse (`URGENT_DELIVERY_MISMATCH`), with the reason to show. */
  warnings: { code: string; message: string }[]
  items: Omit<
    InvoiceItem,
    "id" | "code" | "name" | "catalog_name" | "proxy_name" | "department_name"
  >[]
}

/**
 * A patient type's discount policy. `is_custom`: the cashier types Discount (Amt) or (%).
 * `reference`: the bill names the record the discount is given for (`discount_reference_id`). `requires_approval`: the
 * discount waits for the cash in-charge.
 */
export type DiscountPolicy = {
  id: number
  code: string
  name: string
  rates: DiscountRate[]
  is_custom: boolean
  reference: DiscountReferenceOption | null
  requires_approval: boolean
}

export type PatientTypeFieldOption = { field: PatientTypeField; label: string }

/**
 * `PatientTypeResource`: every patient type in dropdown order; a disabled one (`is_active` false)
 * is shown greyed out and can't be picked. The fields it needs (`fields`, all required and
 * labelled for the type; any other is refused), whether its bill may be left due, and its active
 * discount policies.
 */
export type PatientTypeOption = {
  value: PatientType
  label: string
  is_active: boolean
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
  payment_status?: PaymentStatus | null
  /** Active bills not fully paid. */
  has_due?: boolean | null
  /** Money owed back: everything paid on a cancelled bill, or paid past the payable. */
  has_refund_due?: boolean | null
}

/**
 * One copy a bill prints (Money Receipt's copy selection): the Customer Copy, the Lab Copy or a
 * Non-Lab department's slip. `key` is sent back to print or preview only that copy.
 */
export type InvoiceCopy = {
  key: string
  title: string
  /** With its room in the branch; null on the Customer Copy. */
  department: string | null
  /** `code name` of each test it lists. */
  tests: string[]
}

/** `filter[status]` of `GET /api/billing/discount-approvals` (default `pending`). */
export type DiscountApprovalFilter = Exclude<
  DiscountApprovalStatus,
  "not_required"
>

/** Sorts the backend allows. Column ids in the table use the same names. */
export const invoiceSortableColumns = ["billed_at", "invoice_no"] as const
