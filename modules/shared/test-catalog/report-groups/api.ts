import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import { emptyToNull } from "@/lib/utils"
import type { ReportGroupOutput } from "@/modules/shared/test-catalog/report-groups/schemas"
import type {
  ReportGroup,
  ReportGroupFilters,
} from "@/modules/shared/test-catalog/report-groups/types"

const basePath = "/api/catalog/report-groups"

export type ReportGroupListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: ReportGroupFilters
}

/** The report groups with their exam counts, in their sort order unless `sort` says otherwise. */
export async function listReportGroups(
  params: ReportGroupListParams
): Promise<PaginatedResponse<ReportGroup>> {
  const response = await apiClient.get<PaginatedResponse<ReportGroup>>(
    basePath,
    { params }
  )
  return response.data
}

function toReportGroupPayload(values: ReportGroupOutput) {
  return {
    name: values.name.trim(),
    report_header: emptyToNull(values.report_header),
    sort_order: values.sort_order,
    is_active: values.is_active,
  }
}

export async function createReportGroup(
  values: ReportGroupOutput
): Promise<ReportGroup> {
  const response = await apiClient.post<ResourceResponse<ReportGroup>>(
    basePath,
    toReportGroupPayload(values)
  )
  return response.data.data
}

export type UpdateReportGroupInput = { id: number; values: ReportGroupOutput }

/** Edits every field, the status included (activate / deactivate go through here too). */
export async function updateReportGroup({
  id,
  values,
}: UpdateReportGroupInput): Promise<ReportGroup> {
  const response = await apiClient.put<ResourceResponse<ReportGroup>>(
    `${basePath}/${id}`,
    toReportGroupPayload(values)
  )
  return response.data.data
}
