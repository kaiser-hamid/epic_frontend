import { apiClient } from "@/lib/api-client"
import type { ResourceResponse } from "@/lib/api-types"
import { toFormData } from "@/lib/form-data"
import { localDateTimeToIso } from "@/lib/format"
import { emptyToNull } from "@/lib/utils"
import type { CorporateCheckupInvoiceValues } from "@/modules/shared/billing/corporate-checkup-invoices/schemas"
import type {
  CheckupCompanyOption,
  CheckupEmployee,
} from "@/modules/shared/billing/corporate-checkup-invoices/types"
import type { CorporateEmployee } from "@/modules/shared/billing/corporate-checkups/types"
import { referralPayload } from "@/modules/shared/billing/invoices/api"
import type { Invoice } from "@/modules/shared/billing/invoices/types"

const basePath = "/api/billing/corporate-checkup-invoices"

/** Every active company engaged for the pre-health checkup, by name. */
export async function listCheckupCompanyOptions(): Promise<
  CheckupCompanyOption[]
> {
  const response = await apiClient.get<
    ResourceResponse<CheckupCompanyOption[]>
  >(`${basePath}/companies`)
  return response.data.data
}

/**
 * The company's active employees whose name, employee ID or phone contains `search`, by name (at
 * most 20). Those already checked up come too, with their bill (`checkup`), to show why they
 * can't be picked.
 */
export async function searchCheckupEmployees(
  corporateId: number,
  search: string
): Promise<CorporateEmployee[]> {
  const response = await apiClient.get<ResourceResponse<CorporateEmployee[]>>(
    `${basePath}/employees`,
    { params: { corporate_id: corporateId, search } }
  )
  return response.data.data
}

/** One employee with their company's address and their exam group in full. */
export async function getCheckupEmployee(id: number): Promise<CheckupEmployee> {
  const response = await apiClient.get<ResourceResponse<CheckupEmployee>>(
    `${basePath}/employees/${id}`
  )
  return response.data.data
}

/**
 * The form as sent: the employee (the server takes the patient, group and price from them), the
 * referral without a staff reference, delivery as UTC ISO 8601, and the photos (so the body goes
 * as multipart form data). No payment: the whole bill stays due to the company.
 */
export function toCreateCorporateCheckupInvoicePayload(
  values: CorporateCheckupInvoiceValues,
  idempotencyKey: string
) {
  return {
    idempotency_key: idempotencyKey,
    corporate_employee_id: values.corporate_employee_id,
    referral: {
      ...referralPayload(values.referral),
      referred_by_staff_id: undefined,
    },
    remarks: emptyToNull(values.remarks),
    delivery_at: localDateTimeToIso(values.delivery_at),
    documents: values.documents,
  }
}

export type CreateCorporateCheckupInvoiceInput = {
  values: CorporateCheckupInvoiceValues
  /** One per form session: a resubmit returns the bill already saved instead of a second one. */
  idempotencyKey: string
}

/**
 * Saves the checkup bill (registering the employee as a patient on their first). Refused with
 * `CORPORATE_CHECKUP_ALREADY_TAKEN` when the employee already has a live checkup bill, and
 * `CORPORATE_CHECKUP_NOT_BILLABLE` (the message says why) when the employee, the company or the
 * group can't be billed.
 */
export async function createCorporateCheckupInvoice({
  values,
  idempotencyKey,
}: CreateCorporateCheckupInvoiceInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    basePath,
    toFormData(toCreateCorporateCheckupInvoicePayload(values, idempotencyKey))
  )
  return response.data.data
}
