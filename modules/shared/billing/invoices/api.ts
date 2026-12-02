import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import { localDateTimeToIso } from "@/lib/format"
import { emptyToNull } from "@/lib/utils"
import { PaymentMethod, type PatientType } from "@/modules/shared/billing/enums"
import {
  recordTestTypes,
  type InvoiceValues,
  type NewPatientValues,
  type TestLineValues,
} from "@/modules/shared/billing/invoices/schemas"
import type {
  DiscountReference,
  Invoice,
  InvoiceFilters,
  InvoiceQuote,
  PatientTypeOption,
} from "@/modules/shared/billing/invoices/types"
import type { TestType } from "@/modules/shared/test-catalog/enums"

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

/** The patient type's discount references whose code or name contains `search`; exact code first. */
export async function lookupDiscountReferences(
  patientType: PatientType,
  search: string
): Promise<DiscountReference[]> {
  const response = await apiClient.get<ResourceResponse<DiscountReference[]>>(
    `${basePath}/discount-references/lookup`,
    { params: { patient_type: patientType, search } }
  )
  return response.data.data
}

export type QuoteInput = {
  items: { test_item_id: number; quantity: number }[]
  patient_type: PatientType
  discount_policy_id?: number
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
 * Picked lines → `{ test_item_id, quantity }`, skipping rows without a test. The quantity is
 * not entered on the form: every line is billed as 1.
 */
export function billedLines(lines: readonly Partial<TestLineValues>[]) {
  return lines.flatMap((line) =>
    line.test_item_id === undefined
      ? []
      : [{ test_item_id: line.test_item_id, quantity: 1 }]
  )
}

/**
 * Form values → request body. Sends exactly one of `patient_id` (found by phone) / `patient`,
 * test lines without their display-only `item`, no `doctor_id` on a self referral, the typed
 * invoice no only when given, the patient type's fields only when filled (the form clears them
 * when the type changes), and `test_type_details` only when an item that opens the record of a
 * test type in `detailTestTypes` is on the bill: today a Blood Bank process item, whose case
 * takes "Care of" (empty values dropped, so the server reports what is missing). Lab or imaging
 * items open their own record but take no details, and Blood Bank charges open nothing. Empty
 * optional numbers stay `undefined` and are dropped from the JSON. The paid taka go as paisa
 * and the delivery time as UTC ISO 8601; "Given" is never sent.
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
      second_doctor_id: referral.second_doctor_id,
      remark: emptyToNull(referral.remark),
      referred_by_staff_id: referral.referred_by_staff_id,
    },
    patient_type: values.patient_type,
    hn_card_no: values.hn_card_no.trim() || undefined,
    discount_reference_code: values.discount_reference_code || undefined,
    corporate_patient_id: values.corporate_patient_id.trim() || undefined,
    discount_employee_id: values.discount_employee_id,
    discount_doctor_id: values.discount_doctor_id,
    discount_policy_id: values.discount_policy_id,
    delivery_at: localDateTimeToIso(values.delivery_at),
    payment_method: values.payment_method,
    // An online bill is paid through its link, never at the counter.
    paid_amount:
      values.payment_method === PaymentMethod.Online
        ? 0
        : values.paid_amount * 100,
    test_type_details: takesDetails
      ? Object.fromEntries(
          Object.entries(values.test_type_details).filter(
            ([, value]) => value !== undefined && value !== ""
          )
        )
      : undefined,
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
 * Saves the bill (registering a new patient if needed). A bill with a Blood Bank process item (mixed with
 * other items or not) also opens its case in the same transaction.
 */
export async function createInvoice({
  values,
  idempotencyKey,
  detailTestTypes,
}: CreateInvoiceInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices`,
    toCreateInvoicePayload(values, idempotencyKey, detailTestTypes)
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
 * Cancels a bill nothing was paid on, with a reason; an online bill's payment link is closed at the
 * gateway first. `INVOICE_HAS_PAYMENT` when money was paid (also when the patient paid online just
 * now; the bill is then recorded paid), `INVOICE_OPENED_RECORD` when it opened a Blood Bank case,
 * `ONLINE_PAYMENT_IN_PROGRESS` while the patient is at the checkout. Needs `sh.billing.cancel`.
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

export type PrintInvoiceInput = { id: number; reprintReason?: string }

/**
 * Logs the print and returns the bill PDF: the Customer Copy, the Lab Copy (Lab and Outsourcing items), then
 * a Non-Lab Copy per other department, each with its room in the branch. The first print is the "Original Copy"; later ones are "Duplicate Copy" and
 * answer `REPRINT_REASON_REQUIRED` without a reason. An online bill not yet fully paid answers
 * `ONLINE_PAYMENT_INCOMPLETE` (with `paid_amount` and `due_amount` in the context).
 */
export async function printInvoice({
  id,
  reprintReason,
}: PrintInvoiceInput): Promise<Blob> {
  const response = await apiClient.post<Blob>(
    `${basePath}/invoices/${id}/print`,
    { reprint_reason: reprintReason?.trim() || null },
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
