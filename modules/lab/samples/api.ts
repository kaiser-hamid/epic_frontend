import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import type {
  CollectedInvoiceFilters,
  CollectedInvoiceRow,
  LabSampleCollection,
  LabSampleFilters,
  LabSampleRow,
} from "@/modules/lab/samples/types"

const basePath = "/api/lab"

export type LabSampleListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: LabSampleFilters
}

export type CollectedInvoiceListParams = Omit<
  ListParams,
  "filter" | "include"
> & {
  filter?: CollectedInvoiceFilters
}

export type PrintLabSampleLabelsInput = {
  orderId: number
  sampleIds: number[]
  /** Required when any of the labels was printed before. */
  reprintReason?: string
}

/** A Lab No is all digits; an invoice no starts with its branch code. */
export function isLabNo(scanned: string): boolean {
  return /^\d+$/.test(scanned.trim())
}

/**
 * A bill's Sample Collection screen, by its invoice no or one of its Lab Nos.
 * `404 LAB_ORDER_NOT_FOUND` when no lab order of the session branch matches.
 */
export async function findLabSampleCollection(
  scanned: string
): Promise<LabSampleCollection> {
  const value = scanned.trim()
  const response = await apiClient.get<ResourceResponse<LabSampleCollection>>(
    `${basePath}/sample-collection`,
    { params: isLabNo(value) ? { lab_no: value } : { invoice_no: value } }
  )
  return response.data.data
}

/**
 * Collects the ticked uncollected tubes, all or none, and logs their first label prints. The same
 * `idempotencyKey` resubmitted returns the same tubes. `409 LAB_SAMPLE_NOT_PENDING` when one
 * was collected meanwhile.
 */
export async function collectLabSamples(
  orderId: number,
  sampleIds: number[],
  idempotencyKey: string
): Promise<LabSampleCollection> {
  const response = await apiClient.post<ResourceResponse<LabSampleCollection>>(
    `${basePath}/orders/${orderId}/samples/collect`,
    { idempotency_key: idempotencyKey, sample_ids: sampleIds }
  )
  return response.data.data
}

/**
 * Pulls the chosen exams of the bill's uncollected tubes away: those of one tube move together onto
 * one new Lab No, the rest keep theirs, and a tube whose exams are all chosen stays as it is. The
 * bill is unchanged. `422 LAB_SPLIT_LEAVES_NO_TEST` when no tube would be split.
 */
export async function splitLabSamples(
  orderId: number,
  testIds: number[]
): Promise<LabSampleCollection> {
  const response = await apiClient.post<ResourceResponse<LabSampleCollection>>(
    `${basePath}/orders/${orderId}/samples/split`,
    { test_ids: testIds }
  )
  return response.data.data
}

/**
 * Logs the print of one or more collected tubes' labels (all or none) and returns the screen with
 * their printer commands. `409 LAB_SAMPLE_NOT_COLLECTED` when one is not collected yet, `422
 * REPRINT_REASON_REQUIRED` when one was printed before and no reason is given.
 */
export async function printLabSampleLabels({
  orderId,
  sampleIds,
  reprintReason,
}: PrintLabSampleLabelsInput): Promise<LabSampleCollection> {
  const response = await apiClient.post<ResourceResponse<LabSampleCollection>>(
    `${basePath}/orders/${orderId}/sample-labels`,
    { sample_ids: sampleIds, reprint_reason: reprintReason?.trim() || null }
  )
  return response.data.data
}

/** The branch's tubes for the Not Collected tab; oldest first by default. */
export async function listLabSamples(
  params: LabSampleListParams
): Promise<PaginatedResponse<LabSampleRow>> {
  const response = await apiClient.get<PaginatedResponse<LabSampleRow>>(
    `${basePath}/samples`,
    { params }
  )
  return response.data
}

/** The invoices the signed-in user collected a tube of, each once; last collected first by default. */
export async function listCollectedInvoices(
  params: CollectedInvoiceListParams
): Promise<PaginatedResponse<CollectedInvoiceRow>> {
  const response = await apiClient.get<PaginatedResponse<CollectedInvoiceRow>>(
    `${basePath}/collected-invoices`,
    { params }
  )
  return response.data
}
