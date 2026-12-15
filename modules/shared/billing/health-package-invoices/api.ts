import { emptyToNull } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import type { ResourceResponse } from "@/lib/api-types"
import { toFormData } from "@/lib/form-data"
import { localDateTimeToIso } from "@/lib/format"
import type { HealthPackage } from "@/modules/shared/billing/health-packages/types"
import type { HealthPackageInvoiceValues } from "@/modules/shared/billing/health-package-invoices/schemas"
import {
  newPatientPayload,
  paymentMethodBody,
  referralPayload,
} from "@/modules/shared/billing/invoices/api"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import type { Doctor } from "@/modules/shared/doctor/types"
import type { Gender } from "@/modules/shared/patient/enums"

const basePath = "/api/billing/health-package-invoices"

/**
 * The active packages, by name, with their items and today's totals; only those for `gender` when
 * it is given (a Both package suits everyone). `is_billable` false: listed, but it can't be billed
 * today.
 */
export async function listBillableHealthPackages(
  gender: Gender | null
): Promise<HealthPackage[]> {
  const response = await apiClient.get<ResourceResponse<HealthPackage[]>>(
    `${basePath}/packages`,
    { params: gender ? { gender } : {} }
  )
  return response.data.data
}

export type HealthPackageInvoiceDefaults = {
  /** The referral doctor the form starts with; null when none is configured. */
  doctor: Doctor | null
}

export async function getHealthPackageInvoiceDefaults(): Promise<HealthPackageInvoiceDefaults> {
  const response = await apiClient.get<
    ResourceResponse<HealthPackageInvoiceDefaults>
  >(`${basePath}/defaults`)
  return response.data.data
}

/**
 * The form as sent: the patient's id or new details, the package, the referral, delivery as UTC
 * ISO 8601, the paid taka as paisa, and the photos (so the body goes as multipart form data).
 * "Given" is never sent.
 */
export function toCreateHealthPackageInvoicePayload(
  values: HealthPackageInvoiceValues,
  idempotencyKey: string
) {
  return {
    idempotency_key: idempotencyKey,
    health_package_id: values.health_package_id,
    ...(values.patient_id !== undefined
      ? { patient_id: values.patient_id }
      : { patient: newPatientPayload(values.patient) }),
    referral: referralPayload(values.referral),
    remarks: emptyToNull(values.remarks),
    delivery_at: localDateTimeToIso(values.delivery_at),
    ...paymentMethodBody(values),
    paid_amount: values.paid_amount * 100,
    documents: values.documents,
  }
}

export type CreateHealthPackageInvoiceInput = {
  values: HealthPackageInvoiceValues
  /** One per form session: a resubmit returns the bill already saved instead of a second one. */
  idempotencyKey: string
}

/** Saves the package bill (registering a new patient if needed). */
export async function createHealthPackageInvoice({
  values,
  idempotencyKey,
}: CreateHealthPackageInvoiceInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    basePath,
    toFormData(toCreateHealthPackageInvoicePayload(values, idempotencyKey))
  )
  return response.data.data
}
