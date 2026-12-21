import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import type { CollectionTimeOutput } from "@/modules/shared/test-catalog/collection-times/schemas"
import type {
  CollectionTime,
  CollectionTimeFilters,
} from "@/modules/shared/test-catalog/collection-times/types"

const basePath = "/api/catalog/collection-times"

export type CollectionTimeListParams = Omit<
  ListParams,
  "filter" | "include"
> & {
  filter?: CollectionTimeFilters
}

/** The collection times in their sort order unless `sort` says otherwise. */
export async function listCollectionTimes(
  params: CollectionTimeListParams
): Promise<PaginatedResponse<CollectionTime>> {
  const response = await apiClient.get<PaginatedResponse<CollectionTime>>(
    basePath,
    { params }
  )
  return response.data
}

export function toCollectionTimePayload(values: CollectionTimeOutput) {
  return {
    name: values.name.trim(),
    minutes_after: values.minutes_after ?? null,
    sort_order: values.sort_order,
    is_active: values.is_active,
  }
}

export async function createCollectionTime(
  values: CollectionTimeOutput
): Promise<CollectionTime> {
  const response = await apiClient.post<ResourceResponse<CollectionTime>>(
    basePath,
    toCollectionTimePayload(values)
  )
  return response.data.data
}

export type UpdateCollectionTimeInput = {
  id: number
  values: CollectionTimeOutput
}

/** Edits every field, the status included (activate / deactivate go through here too). */
export async function updateCollectionTime({
  id,
  values,
}: UpdateCollectionTimeInput): Promise<CollectionTime> {
  const response = await apiClient.put<ResourceResponse<CollectionTime>>(
    `${basePath}/${id}`,
    toCollectionTimePayload(values)
  )
  return response.data.data
}
