import { apiClient } from "@/lib/api-client"
import type { ResourceResponse } from "@/lib/api-types"
import { ReportType } from "@/modules/shared/test-catalog/enums"
import type { ReportGroup } from "@/modules/shared/test-catalog/report-groups/types"
import type { SampleType } from "@/modules/shared/test-catalog/sample-types/types"
import type {
  CollectionsValues,
  SampleReportValues,
  VacuetteValues,
} from "@/modules/shared/test-catalog/test-item-settings/schemas"
import type { TestItemSettings } from "@/modules/shared/test-catalog/test-item-settings/types"

const basePath = "/api/catalog/test-items"

const idOrNull = (value: string) => (value === "" ? null : Number(value))

/** An exam's Additional Settings, all tabs. Refused with `TEST_ITEM_NOT_EXAM` for other items. */
export async function getTestItemSettings(
  id: number
): Promise<TestItemSettings> {
  const response = await apiClient.get<ResourceResponse<TestItemSettings>>(
    `${basePath}/${id}/settings`
  )
  return response.data.data
}

const textOrNull = (value: string) => {
  const trimmed = value.trim()
  return trimmed === "" ? null : trimmed
}

/** A report group is sent for a Group Report only. */
export function toSampleReportPayload(values: SampleReportValues) {
  return {
    sample_type_id: idOrNull(values.sample_type_id),
    min_collection_volume: textOrNull(values.min_collection_volume),
    collection_instructions: textOrNull(values.collection_instructions),
    report_type: values.report_type,
    report_group_id:
      values.report_type === ReportType.Group
        ? idOrNull(values.report_group_id)
        : null,
  }
}

/** The service items go in their order; the list replaces the saved one. */
export function toVacuettePayload(values: VacuetteValues) {
  return {
    collect_individually: values.collect_individually,
    collect_needle_individually: values.collect_needle_individually,
    collection_times: values.collection_times ?? null,
    service_items: values.service_items.map((row) => ({
      service_item_id: row.service_item_id,
      is_active: row.is_active,
    })),
  }
}

/** The whole list in its order; it replaces the saved one. */
export function toCollectionsPayload(values: CollectionsValues) {
  return {
    collections: values.collections.map((row) => ({
      part_item_id: row.part_item_id,
      sequence: row.sequence,
      own_tube: row.own_tube,
      is_active: row.is_active,
    })),
  }
}

export type UpdateSettingsInput<TValues> = { id: number; values: TValues }

async function putSettings(
  id: number,
  tab: string,
  body: object
): Promise<TestItemSettings> {
  const response = await apiClient.put<ResourceResponse<TestItemSettings>>(
    `${basePath}/${id}/settings/${tab}`,
    body
  )
  return response.data.data
}

export function updateSampleReport({
  id,
  values,
}: UpdateSettingsInput<SampleReportValues>) {
  return putSettings(id, "sample-report", toSampleReportPayload(values))
}

export function updateVacuette({
  id,
  values,
}: UpdateSettingsInput<VacuetteValues>) {
  return putSettings(id, "vacuette", toVacuettePayload(values))
}

export function updateCollections({
  id,
  values,
}: UpdateSettingsInput<CollectionsValues>) {
  return putSettings(id, "collections", toCollectionsPayload(values))
}

/** Active sample types, by name. */
export async function listSampleTypeOptions(): Promise<SampleType[]> {
  const response = await apiClient.get<ResourceResponse<SampleType[]>>(
    `${basePath}/sample-type-options`
  )
  return response.data.data
}

/** Active report groups, in their sort order. */
export async function listReportGroupOptions(): Promise<ReportGroup[]> {
  const response = await apiClient.get<ResourceResponse<ReportGroup[]>>(
    `${basePath}/report-group-options`
  )
  return response.data.data
}
