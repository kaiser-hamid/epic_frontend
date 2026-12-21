import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import type { SampleTypeOutput } from "@/modules/shared/test-catalog/sample-types/schemas"
import type {
  SampleType,
  SampleTypeFilters,
} from "@/modules/shared/test-catalog/sample-types/types"

const basePath = "/api/catalog/sample-types"

export type SampleTypeListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: SampleTypeFilters
}

/** The sample types with their exam counts, by name unless `sort` says otherwise. */
export async function listSampleTypes(
  params: SampleTypeListParams
): Promise<PaginatedResponse<SampleType>> {
  const response = await apiClient.get<PaginatedResponse<SampleType>>(
    basePath,
    { params }
  )
  return response.data
}

function toSampleTypePayload(values: SampleTypeOutput) {
  return { name: values.name.trim(), is_active: values.is_active }
}

export async function createSampleType(
  values: SampleTypeOutput
): Promise<SampleType> {
  const response = await apiClient.post<ResourceResponse<SampleType>>(
    basePath,
    toSampleTypePayload(values)
  )
  return response.data.data
}

export type UpdateSampleTypeInput = { id: number; values: SampleTypeOutput }

/** Edits the name and status (activate / deactivate go through here too); the code never changes. */
export async function updateSampleType({
  id,
  values,
}: UpdateSampleTypeInput): Promise<SampleType> {
  const response = await apiClient.put<ResourceResponse<SampleType>>(
    `${basePath}/${id}`,
    toSampleTypePayload(values)
  )
  return response.data.data
}
