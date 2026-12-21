import { apiClient } from "@/lib/api-client"
import type { ResourceResponse } from "@/lib/api-types"
import type { CollectionTime } from "@/modules/shared/test-catalog/collection-times/types"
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

/** A report group is sent for a Group Report only. */
export function toSampleReportPayload(values: SampleReportValues) {
  return {
    sample_type_id: idOrNull(values.sample_type_id),
    report_type: values.report_type,
    report_group_id:
      values.report_type === ReportType.Group
        ? idOrNull(values.report_group_id)
        : null,
  }
}

export function toVacuettePayload(values: VacuetteValues) {
  return {
    container_item_id: idOrNull(values.container_item_id),
    collect_individually: values.collect_individually,
    needle: values.needle,
    collection_time_id: idOrNull(values.collection_time_id),
  }
}

/** The whole list in its order; it replaces the saved one. */
export function toCollectionsPayload(values: CollectionsValues) {
  return {
    collections: values.collections.map((row) => ({
      part_item_id: row.part_item_id,
      collection_time_id: idOrNull(row.collection_time_id),
      own_tube: row.own_tube,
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

/** Active collection times, in their sort order. */
export async function listCollectionTimeOptions(): Promise<CollectionTime[]> {
  const response = await apiClient.get<ResourceResponse<CollectionTime[]>>(
    `${basePath}/collection-time-options`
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
