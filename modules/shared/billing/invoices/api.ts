import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import { toFormData } from "@/lib/form-data"
import { localDateTimeToIso } from "@/lib/format"
import { emptyToNull } from "@/lib/utils"
import {
  DeliveryStatus,
  type PatientType,
} from "@/modules/shared/billing/enums"
import {
  recordTestTypes,
  type InvoiceValues,
  type NewPatientValues,
  type TestLineValues,
} from "@/modules/shared/billing/invoices/schemas"
import type {
  DiscountApprovalFilter,
  DiscountReference,
  Invoice,
  InvoiceCopy,
  InvoiceFilters,
  InvoiceQuote,
  PatientTypeOption,
} from "@/modules/shared/billing/invoices/types"
import {
  TestItemKind,
  type TestType,
} from "@/modules/shared/test-catalog/enums"
import type { TestItem } from "@/modules/shared/test-catalog/types"

const basePath = "/api/billing"

export type InvoiceListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: InvoiceFilters
}

/**
 * Newest first by default. Rows embed the patient, and their lines so the row carries
 * `test_types` (a bill may mix them).
 */
export async function listInvoices(
  params: InvoiceListParams
): Promise<PaginatedResponse<Invoice>> {
  const response = await apiClient.get<PaginatedResponse<Invoice>>(
    `${basePath}/invoices`,
    { params: { ...params, include: "items.testItem" } }
  )
  return response.data
}

export async function getInvoice(id: number): Promise<Invoice> {
  const response = await apiClient.get<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}`
  )
  return response.data.data
}

/** Every patient type with its fields and active discount policies, in dropdown order. */
export async function listPatientTypes(): Promise<PatientTypeOption[]> {
  const response = await apiClient.get<ResourceResponse<PatientTypeOption[]>>(
    `${basePath}/patient-types`
  )
  return response.data.data
}

/**
 * Active records of a discount policy's reference type (staff accounts, or the
 * entries of a Marketing > Discount Beneficiaries list) whose code or name contains the search (case-insensitive), an exact code first; at most 20.
 */
export async function lookupDiscountReferences(
  discountPolicyId: number,
  search: string
): Promise<DiscountReference[]> {
  const response = await apiClient.get<ResourceResponse<DiscountReference[]>>(
    `${basePath}/discount-references/lookup`,
    { params: { discount_policy_id: discountPolicyId, search } }
  )
  return response.data.data
}

/** A custom discount as the server takes it: the amount in paisa or the percent in basis points. */
export type CustomDiscountInput = {
  custom_discount_amount?: number
  custom_discount_rate_bp?: number
}

/** A billed line as the server takes it; `delivery_status` on exam lines only. */
export type BilledLine = {
  test_item_id: number
  quantity: number
  delivery_status?: DeliveryStatus
}

export type QuoteInput = {
  items: BilledLine[]
  patient_type: PatientType
  discount_policy_id?: number
} & CustomDiscountInput

/**
 * The custom discount field typed last (taka or percent, up to two decimals), in the server's
 * units; nothing when neither was typed.
 */
export function customDiscountInput(
  values: Pick<
    InvoiceValues,
    "custom_discount_by" | "custom_discount_amount" | "custom_discount_percent"
  >
): CustomDiscountInput {
  if (
    values.custom_discount_by === "amount" &&
    values.custom_discount_amount !== undefined
  ) {
    return {
      custom_discount_amount: Math.round(values.custom_discount_amount * 100),
    }
  }
  if (
    values.custom_discount_by === "percent" &&
    values.custom_discount_percent !== undefined
  ) {
    return {
      custom_discount_rate_bp: Math.round(values.custom_discount_percent * 100),
    }
  }
  return {}
}

/** The totals the server would bill for these lines; nothing is saved. */
export async function quoteInvoice(input: QuoteInput): Promise<InvoiceQuote> {
  const response = await apiClient.post<ResourceResponse<InvoiceQuote>>(
    `${basePath}/invoices/quote`,
    input
  )
  return response.data.data
}

function newPatientPayload(patient: NewPatientValues) {
  return {
    title: patient.title || null,
    name: patient.name.trim(),
    age_years: patient.age_years,
    age_months: patient.age_months,
    age_days: patient.age_days,
    date_of_birth: patient.date_of_birth || null,
    gender: patient.gender || null,
    marital_status: patient.marital_status || null,
    blood_group: patient.blood_group || null,
    phone: emptyToNull(patient.phone),
    address: emptyToNull(patient.address),
    national_id: emptyToNull(patient.national_id),
  }
}

/**
 * Picked lines → `{ test_item_id, quantity, delivery_status }`, skipping rows without a test. The
 * quantity is not entered on the form: a test is billed as 1, a needle or tube line as Add
 * Vacuette gave it. Exam lines carry their delivery status (Normal unless Urgent was chosen);
 * other lines have none.
 */
export function billedLines(
  lines: readonly Partial<TestLineValues>[]
): BilledLine[] {
  return lines.flatMap((line) =>
    line.test_item_id === undefined
      ? []
      : [
          {
            test_item_id: line.test_item_id,
            quantity: line.quantity ?? 1,
            ...(line.item?.kind === TestItemKind.Exam
              ? {
                  delivery_status:
                    line.delivery_status ?? DeliveryStatus.Normal,
                }
              : {}),
          },
        ]
  )
}

export function isVacuetteLine(line: Partial<TestLineValues>): boolean {
  return line.item?.kind === TestItemKind.Consumable
}

/** A needle or tube the bill's tests need: the catalog item plus how many to bill. */
export type CollectionItem = TestItem & { quantity: number }

export type CollectionItemsInput = {
  items: { test_item_id: number; quantity: number }[]
  patient_id?: number
  patient_date_of_birth?: string
  patient_age_years?: number
}

/**
 * The tests on the form and the patient's age (it picks the needle: the butterfly one under 1
 * year) as Add Vacuette sends them: the found patient's id, else the typed date of birth, else
 * the typed age in years.
 */
export function collectionItemsInput(
  values: Pick<InvoiceValues, "items" | "patient_id" | "patient">
): CollectionItemsInput {
  const items = billedLines(
    values.items.filter((line) => !isVacuetteLine(line))
  ).map(({ test_item_id, quantity }) => ({ test_item_id, quantity }))
  if (values.patient_id !== undefined) {
    return { items, patient_id: values.patient_id }
  }
  if (values.patient.date_of_birth !== "") {
    return { items, patient_date_of_birth: values.patient.date_of_birth }
  }
  return { items, patient_age_years: values.patient.age_years }
}

/**
 * The form's lines with the needle and tube lines replaced by `vacuette`: the tests first, then
 * the needle and tubes, then empty rows to add the next test: one, or as many as keep the table
 * at `minRows`.
 */
export function withVacuetteLines(
  lines: readonly Partial<TestLineValues>[],
  vacuette: readonly CollectionItem[],
  minRows = 1
): Partial<TestLineValues>[] {
  const filled = [
    ...lines.filter(
      (line) => line.test_item_id !== undefined && !isVacuetteLine(line)
    ),
    ...vacuette.map(({ quantity, ...item }) => ({
      test_item_id: item.id,
      item,
      quantity,
    })),
  ]
  const empty = Math.max(1, minRows - filled.length)
  return [...filled, ...Array.from({ length: empty }, () => ({}))]
}

/**
 * Add Vacuette: the needles and tubes the tests need, the needle first. Nothing is saved; saving
 * refuses a bill whose needle and tube lines differ (`COLLECTION_ITEMS_MISMATCH`).
 * `COLLECTION_ITEM_MISSING` when the catalog has no active needle or tube for them.
 */
export async function getCollectionItems(
  input: CollectionItemsInput
): Promise<CollectionItem[]> {
  const response = await apiClient.post<ResourceResponse<CollectionItem[]>>(
    `${basePath}/invoices/collection-items`,
    input
  )
  return response.data.data
}

/**
 * Form values → request body. Sends exactly one of `patient_id` (found by phone) / `patient`,
 * test lines without their display-only `item`, no `doctor_id` on a self referral, the typed
 * invoice no only when given, the patient type's fields only when filled (the form clears them
 * when the type changes), and `test_type_details` only when an item that opens the record of a
 * test type in `detailTestTypes` is on the bill: today a Blood Bank process item, whose case
 * takes "Care of" (empty values dropped, so the server reports what is missing). Lab or imaging
 * items open their own record but take no details, and Blood Bank charges open nothing. Empty
 * optional numbers stay `undefined` and are dropped from the body. The paid taka go as paisa
 * and the delivery time as UTC ISO 8601; "Given" is never sent. `documents` are the prescription
 * photos (`documents[0]`, `documents[1]`, …), which is why `createInvoice` sends the body as
 * multipart form data.
 */
export function toCreateInvoicePayload(
  values: InvoiceValues,
  idempotencyKey: string,
  detailTestTypes: readonly TestType[]
) {
  const { referral } = values
  const takesDetails = recordTestTypes(values.items).some((testType) =>
    detailTestTypes.includes(testType)
  )

  return {
    idempotency_key: idempotencyKey,
    invoice_no: values.invoice_no.trim() || undefined,
    ...(values.patient_id !== undefined
      ? { patient_id: values.patient_id }
      : { patient: newPatientPayload(values.patient) }),
    items: billedLines(values.items),
    referral: {
      is_self_referral: referral.is_self_referral,
      doctor_id: referral.is_self_referral ? undefined : referral.doctor_id,
      // No second doctor on a self referral either (the server refuses one).
      second_doctor_id: referral.is_self_referral
        ? undefined
        : referral.second_doctor_id,
      referred_by_staff_id: referral.referred_by_staff_id,
    },
    patient_type: values.patient_type,
    hn_card_no: values.hn_card_no.trim() || undefined,
    discount_policy_id: values.discount_policy_id,
    discount_reference_id: values.discount_reference_id,
    ...customDiscountInput(values),
    remarks: emptyToNull(values.remarks),
    delivery_at: localDateTimeToIso(values.delivery_at),
    payment_method: values.payment_method,
    // Online: what the payment link charges; the rest stays due.
    paid_amount: values.paid_amount * 100,
    test_type_details: takesDetails
      ? Object.fromEntries(
          Object.entries(values.test_type_details).filter(
            ([, value]) => value !== undefined && value !== ""
          )
        )
      : undefined,
    documents: values.documents,
  }
}

export type CreateInvoiceInput = {
  values: InvoiceValues
  /** One per form session: a resubmit returns the bill already saved instead of a second one. */
  idempotencyKey: string
  /** The test types whose module adds bill fields (Blood Bank: "Care of"). */
  detailTestTypes: readonly TestType[]
}

/**
 * Saves the bill (registering a new patient if needed) with its prescription photos, as
 * `multipart/form-data` (see `toFormData`). A bill with a Blood Bank process item (mixed with
 * other items or not) also opens its case in the same transaction.
 */
export async function createInvoice({
  values,
  idempotencyKey,
  detailTestTypes,
}: CreateInvoiceInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices`,
    toFormData(toCreateInvoicePayload(values, idempotencyKey, detailTestTypes))
  )
  return response.data.data
}

/**
 * Asks the payment gateway live what an online bill has received and returns the bill as now
 * recorded (`paid`, `awaiting_payment`, or `link_expired` when the link lapsed unpaid). Throttled
 * to 6 a minute per bill (`TOO_MANY_ATTEMPTS`).
 */
export async function refreshInvoicePayment(id: number): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}/payment/refresh`
  )
  return response.data.data
}

/**
 * Texts the patient the bill's payment link again (the gateway keeps one link per bill; an expired
 * one is reopened and the bill waits for payment again). `PAYMENT_LINK_NOT_ALLOWED` once it is paid.
 */
export async function resendPaymentLink(id: number): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}/payment/link`
  )
  return response.data.data
}

export type CancelInvoiceInput = { id: number; reason: string }

/**
 * Order Cancel: cancels a bill, paid or not, with a reason; everything paid becomes refund due
 * (`refund_due_amount`). An online bill's payment link is closed at the gateway first (a payment
 * the patient made just now is recorded and refunded with the rest). `INVOICE_TEST_TAKEN` when
 * a test on it was taken (a Blood Bank case opened), `ONLINE_PAYMENT_IN_PROGRESS` while the patient is at the checkout.
 * Returns the bill with its `changes` and `payments`. Needs `sh.billing.cancel`.
 */
export async function cancelInvoice({
  id,
  reason,
}: CancelInvoiceInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}/cancel`,
    { reason: reason.trim() }
  )
  return response.data.data
}

export type CancelInvoiceItemsInput = {
  id: number
  itemIds: number[]
  reason: string
}

/**
 * Exam Cancel: takes lines off an issued bill with a reason and reprices it (each remaining line
 * keeps its discount). The cancel lowers the due first; what was paid past the new payable becomes
 * refund due. `APPROVAL_PENDING`, `ONLINE_PAYMENT_PENDING`, `INVOICE_TEST_TAKEN`,
 * `USE_ORDER_CANCEL` (nothing but needles, tubes or the urgent item left) and
 * `URGENT_DELIVERY_MISMATCH` refuse it. Returns the bill with its `changes` and `payments`. Needs
 * `sh.billing.item.cancel`.
 */
export async function cancelInvoiceItems({
  id,
  itemIds,
  reason,
}: CancelInvoiceItemsInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}/items/cancel`,
    { item_ids: itemIds, reason: reason.trim() }
  )
  return response.data.data
}

export type PrintInvoiceInput = {
  id: number
  reprintReason?: string
  /** Only these copies (`InvoiceCopy.key`); left out, every copy prints. */
  copies?: string[]
}

/**
 * Logs the print and returns the bill PDF: the Customer Copy, the Lab Copy (Lab and Outsourcing items), then
 * a Non-Lab Copy per other department, each with its room in the branch. The first print is the "Original Copy"; later ones are "Duplicate Copy" and
 * answer `REPRINT_REASON_REQUIRED` without a reason. An online bill whose link amount is not yet paid answers
 * `ONLINE_PAYMENT_INCOMPLETE` (with `paid_amount`, and `due_amount`: what the link still charges).
 */
export async function printInvoice({
  id,
  reprintReason,
  copies,
}: PrintInvoiceInput): Promise<Blob> {
  const response = await apiClient.post<Blob>(
    `${basePath}/invoices/${id}/print`,
    { reprint_reason: reprintReason?.trim() || null, copies },
    { responseType: "blob" }
  )
  return response.data
}

/** The bill PDF marked "Preview", to look at on screen. Not a print: nothing is logged. */
export async function previewInvoice(id: number): Promise<Blob> {
  const response = await apiClient.get<Blob>(
    `${basePath}/invoices/${id}/preview`,
    { responseType: "blob" }
  )
  return response.data
}

/** Only the chosen copies of the bill PDF, marked "Preview" (Money Receipt's "Show"). */
export async function previewInvoiceCopies({
  id,
  copies,
}: {
  id: number
  copies: string[]
}): Promise<Blob> {
  const response = await apiClient.get<Blob>(
    `${basePath}/invoices/${id}/preview`,
    { params: { "copies[]": copies }, responseType: "blob" }
  )
  return response.data
}

/** The copies the bill prints, in print order, with the tests each lists. */
export async function listInvoiceCopies(id: number): Promise<InvoiceCopy[]> {
  const response = await apiClient.get<{ data: InvoiceCopy[] }>(
    `${basePath}/invoices/${id}/copies`
  )
  return response.data.data
}

/**
 * Only the Customer Copy of the bill PDF, marked "Preview", for the discount approver to look at.
 * Not a print: nothing is logged.
 */
export async function previewCustomerCopy(id: number): Promise<Blob> {
  const response = await apiClient.get<Blob>(
    `${basePath}/invoices/${id}/preview/customer-copy`,
    { responseType: "blob" }
  )
  return response.data
}

/**
 * The prescription photos as a PDF, one photo per page in the order taken, to look at on screen.
 * `PRESCRIPTION_NOT_FOUND` when the bill has none (saved before Capture Prescription).
 */
export async function previewPrescription(id: number): Promise<Blob> {
  const response = await apiClient.get<Blob>(
    `${basePath}/invoices/${id}/prescription`,
    { responseType: "blob" }
  )
  return response.data
}

export type DiscountApprovalListParams = Omit<
  ListParams,
  "filter" | "include" | "sort"
> & {
  filter?: { status?: DiscountApprovalFilter }
}

/**
 * The cash in-charge's list: this branch's bills whose discount needs an approval the user may
 * decide, `pending` unless `filter[status]` says `approved` or `rejected`. Newest bill first.
 */
export async function listDiscountApprovals(
  params: DiscountApprovalListParams
): Promise<PaginatedResponse<Invoice>> {
  const response = await apiClient.get<PaginatedResponse<Invoice>>(
    `${basePath}/discount-approvals`,
    { params }
  )
  return response.data
}

export type ApproveInvoiceDiscountInput = {
  id: number
  amount?: number
  rate_bp?: number
  remark?: string
}

/**
 * Approve the bill's pending discount: as requested (nothing sent), or changed to `amount` (paisa)
 * or `rate_bp` (basis points of the tests it covers). A larger amount than requested is allowed only
 * up to the due (`DISCOUNT_EXCEEDS_DUE`, with `max_amount`); a decided one answers
 * `DISCOUNT_ALREADY_DECIDED`. Returns the repriced bill.
 */
export async function approveInvoiceDiscount({
  id,
  ...body
}: ApproveInvoiceDiscountInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}/discount/approve`,
    { ...body, remark: body.remark?.trim() || undefined }
  )
  return response.data.data
}

export type RejectInvoiceDiscountInput = { id: number; remark: string }

/** Reject the bill's pending discount with a reason: it comes off and becomes due. Final. */
export async function rejectInvoiceDiscount({
  id,
  remark,
}: RejectInvoiceDiscountInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}/discount/reject`,
    { remark: remark.trim() }
  )
  return response.data.data
}

/**
 * The Order Update lookup: this branch's bill with this invoice no (trimmed), with its lines
 * (catalog and proxy names), referral and change history. `INVOICE_NOT_FOUND` (404) when no
 * bill of the session branch has it.
 */
export async function findInvoiceByNumber(invoiceNo: string): Promise<Invoice> {
  const response = await apiClient.get<ResourceResponse<Invoice>>(
    `${basePath}/invoices/find`,
    { params: { invoice_no: invoiceNo.trim() } }
  )
  return response.data.data
}

/**
 * Order Update fields, each sent only when changed. `items`: the lines whose display name
 * changed; an empty `proxy_name` clears it (so does the catalog name itself).
 */
export type UpdateInvoiceInput = {
  id: number
  remarks?: string
  referred_by_staff_id?: number | null
  items?: { id: number; proxy_name: string }[]
  reason?: string
}

/**
 * Saves an Order Update and returns the bill with its history. Only changed values are stored;
 * nothing changed writes nothing. `INVOICE_CANCELLED` on a cancelled bill; needs `sh.billing.update`.
 */
export async function updateInvoice({
  id,
  remarks,
  referred_by_staff_id,
  items,
  reason,
}: UpdateInvoiceInput): Promise<Invoice> {
  const response = await apiClient.patch<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}`,
    {
      ...(remarks !== undefined ? { remarks: emptyToNull(remarks) } : {}),
      ...(referred_by_staff_id !== undefined ? { referred_by_staff_id } : {}),
      ...(items !== undefined
        ? {
            items: items.map((item) => ({
              id: item.id,
              proxy_name: emptyToNull(item.proxy_name),
            })),
          }
        : {}),
      reason: emptyToNull(reason ?? ""),
    }
  )
  return response.data.data
}

export type CollectInvoiceDueInput = {
  id: number
  /** One per collection: a resubmit returns the bill without taking the money again. */
  idempotencyKey: string
  /** Paisa. */
  amount: number
  remarks: string
}

/**
 * Due Collection: takes `amount` (1 paisa up to the due) in cash and returns the bill with its
 * payments. `PAYMENT_EXCEEDS_DUE` (with `due_amount`) beyond the due, `INVOICE_CANCELLED` on a
 * cancelled bill; needs `sh.billing.due.collect`. The payment gateway is never asked.
 */
export async function collectInvoiceDue({
  id,
  idempotencyKey,
  amount,
  remarks,
}: CollectInvoiceDueInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}/payments`,
    { idempotency_key: idempotencyKey, amount, remarks: emptyToNull(remarks) }
  )
  return response.data.data
}

export type RefundInvoiceInput = {
  id: number
  /** One per refund: a resubmit returns the bill without paying back again. */
  idempotencyKey: string
  /** Paisa. */
  amount: number
  reason: string
}

/**
 * Refund Only: pays back `amount`, the whole refund due as the screen showed it, in cash with an
 * optional reason, and returns the bill with its payments (the refund is the last).
 * `REFUND_AMOUNT_MISMATCH` (with `refund_due_amount`) when the refund due changed meanwhile, `NOTHING_TO_REFUND` when nothing is owed back; needs
 * `sh.billing.refund`. Its receipt prints through `printInvoicePayment`.
 */
export async function refundInvoice({
  id,
  idempotencyKey,
  amount,
  reason,
}: RefundInvoiceInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${id}/refunds`,
    { idempotency_key: idempotencyKey, amount, reason: emptyToNull(reason) }
  )
  return response.data.data
}

export type RefundListFilter = "due" | "refunded"

export type RefundListParams = Omit<
  ListParams,
  "filter" | "include" | "sort"
> & {
  filter?: { status?: RefundListFilter }
}

/**
 * Refund Only's list: this branch's bills owing money back (`due`, the default) or with a refund
 * paid (`refunded`), latest cancel first; rows carry their payments.
 */
export async function listRefunds(
  params: RefundListParams
): Promise<PaginatedResponse<Invoice>> {
  const response = await apiClient.get<PaginatedResponse<Invoice>>(
    `${basePath}/refunds`,
    { params }
  )
  return response.data
}

export type PrintInvoicePaymentInput = {
  invoiceId: number
  paymentId: number
  reprintReason?: string
}

/**
 * A payment's receipt: the bill's updated Customer Copy as a PDF, logged per payment. The first
 * print is the "Original Copy"; later ones are "Duplicate Copy" and answer
 * `REPRINT_REASON_REQUIRED` without a reason.
 */
export async function printInvoicePayment({
  invoiceId,
  paymentId,
  reprintReason,
}: PrintInvoicePaymentInput): Promise<Blob> {
  const response = await apiClient.post<Blob>(
    `${basePath}/invoices/${invoiceId}/payments/${paymentId}/print`,
    { reprint_reason: reprintReason?.trim() || null },
    { responseType: "blob" }
  )
  return response.data
}
