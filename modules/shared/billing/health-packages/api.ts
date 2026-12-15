import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import {
  packageItems,
  type HealthPackageOutput,
} from "@/modules/shared/billing/health-packages/schemas"
import type {
  HealthPackage,
  HealthPackageFilters,
  HealthPackageQuote,
} from "@/modules/shared/billing/health-packages/types"
import type { CollectionItem } from "@/modules/shared/billing/invoices/api"

const basePath = "/api/billing/health-packages"

export type HealthPackageListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: HealthPackageFilters
}

/** Every health package with its items and today's totals, by name unless `sort` says otherwise. */
export async function listHealthPackages(
  params: HealthPackageListParams
): Promise<PaginatedResponse<HealthPackage>> {
  const response = await apiClient.get<PaginatedResponse<HealthPackage>>(
    basePath,
    { params }
  )
  return response.data
}

export async function getHealthPackage(id: number): Promise<HealthPackage> {
  const response = await apiClient.get<ResourceResponse<HealthPackage>>(
    `${basePath}/${id}`
  )
  return response.data.data
}

/** Form values → body (PUT takes every field each time). The price goes in paisa. */
export function toHealthPackagePayload(values: HealthPackageOutput) {
  return {
    name: values.name.trim(),
    gender: values.gender,
    items: packageItems(values),
    package_price: Math.round(values.package_price * 100),
    delivery_hours: values.delivery_hours,
    is_active: values.is_active,
  }
}

export type CreateHealthPackageInput = {
  values: HealthPackageOutput
  idempotencyKey: string
}

/**
 * Adds a package. `COLLECTION_ITEMS_MISMATCH` when its needles and tubes are not the ones its
 * exams need (Add Vacuette again); a resubmitted form returns the package already saved.
 */
export async function createHealthPackage({
  values,
  idempotencyKey,
}: CreateHealthPackageInput): Promise<HealthPackage> {
  const response = await apiClient.post<ResourceResponse<HealthPackage>>(
    basePath,
    { ...toHealthPackagePayload(values), idempotency_key: idempotencyKey }
  )
  return response.data.data
}

export type UpdateHealthPackageInput = {
  id: number
  values: HealthPackageOutput
}

/** Edits every field, the status included (activate / deactivate go through here too). */
export async function updateHealthPackage({
  id,
  values,
}: UpdateHealthPackageInput): Promise<HealthPackage> {
  const response = await apiClient.put<ResourceResponse<HealthPackage>>(
    `${basePath}/${id}`,
    toHealthPackagePayload(values)
  )
  return response.data.data
}

export type HealthPackageQuoteInput = {
  items: { test_item_id: number; quantity: number }[]
  package_price: number | null
}

/** The form's items and price (paisa) → their totals at today's rates. Nothing is saved. */
export async function quoteHealthPackage(
  input: HealthPackageQuoteInput
): Promise<HealthPackageQuote> {
  const response = await apiClient.post<ResourceResponse<HealthPackageQuote>>(
    `${basePath}/quote`,
    input
  )
  return response.data.data
}

/**
 * Add Vacuette: the needle and tubes the exams need (an adult's needle), the needle first.
 * `COLLECTION_ITEM_MISSING` when the catalog has no active needle or tube for them.
 */
export async function getHealthPackageCollectionItems(
  examIds: readonly number[]
): Promise<CollectionItem[]> {
  const response = await apiClient.post<ResourceResponse<CollectionItem[]>>(
    `${basePath}/collection-items`,
    { items: examIds.map((id) => ({ test_item_id: id, quantity: 1 })) }
  )
  return response.data.data
}
