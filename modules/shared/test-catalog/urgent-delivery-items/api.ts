import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import type { UrgentDeliveryItemOutput } from "@/modules/shared/test-catalog/urgent-delivery-items/schemas"
import type {
  UrgentDeliveryItemFilters,
  UrgentDeliveryItemRecord,
} from "@/modules/shared/test-catalog/urgent-delivery-items/types"

const basePath = "/api/catalog/urgent-delivery-items"

export type UrgentDeliveryItemListParams = Omit<
  ListParams,
  "filter" | "include"
> & {
  filter?: UrgentDeliveryItemFilters
}

/** The urgent delivery items, deleted ones left out, by urgent lines then rate unless `sort` says otherwise. */
export async function listUrgentDeliveryItems(
  params: UrgentDeliveryItemListParams
): Promise<PaginatedResponse<UrgentDeliveryItemRecord>> {
  const response = await apiClient.get<
    PaginatedResponse<UrgentDeliveryItemRecord>
  >(basePath, { params })
  return response.data
}

/**
 * Form values → body (PUT takes every field each time; the rate must stay the same on edit).
 * Taka become paisa; an empty maximum is sent as null (no upper limit).
 */
export function toUrgentDeliveryItemPayload(values: UrgentDeliveryItemOutput) {
  return {
    name: values.name.trim(),
    rate: Math.round(values.rate * 100),
    urgent_min_lines: values.urgent_min_lines,
    urgent_max_lines: values.urgent_max_lines ?? null,
    is_active: values.is_active,
  }
}

export type CreateUrgentDeliveryItemInput = {
  values: UrgentDeliveryItemOutput
  idempotencyKey: string
}

/** One idempotency key per Add form, so a resubmission returns the item already saved. */
export async function createUrgentDeliveryItem({
  values,
  idempotencyKey,
}: CreateUrgentDeliveryItemInput): Promise<UrgentDeliveryItemRecord> {
  const response = await apiClient.post<
    ResourceResponse<UrgentDeliveryItemRecord>
  >(basePath, {
    ...toUrgentDeliveryItemPayload(values),
    idempotency_key: idempotencyKey,
  })
  return response.data.data
}

export type UpdateUrgentDeliveryItemInput = {
  id: number
  values: UrgentDeliveryItemOutput
}

/** Edits every field, the status included (activate / deactivate go through here too). */
export async function updateUrgentDeliveryItem({
  id,
  values,
}: UpdateUrgentDeliveryItemInput): Promise<UrgentDeliveryItemRecord> {
  const response = await apiClient.put<
    ResourceResponse<UrgentDeliveryItemRecord>
  >(`${basePath}/${id}`, toUrgentDeliveryItemPayload(values))
  return response.data.data
}
