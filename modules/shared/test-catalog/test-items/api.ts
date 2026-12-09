import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import { emptyToNull } from "@/lib/utils"
import type { Department } from "@/modules/shared/test-catalog/departments/types"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"
import type { TestItemOutput } from "@/modules/shared/test-catalog/test-items/schemas"
import type {
  ContainerOption,
  ReservedCodeOption,
  TestItemFilters,
  TestItemRecord,
} from "@/modules/shared/test-catalog/test-items/types"

const basePath = "/api/catalog/test-items"

export type TestItemListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: TestItemFilters
}

/** The test catalog, deleted items left out, by name unless `sort` says otherwise. */
export async function listTestItems(
  params: TestItemListParams
): Promise<PaginatedResponse<TestItemRecord>> {
  const response = await apiClient.get<PaginatedResponse<TestItemRecord>>(
    basePath,
    { params }
  )
  return response.data
}

export async function getTestItem(id: number): Promise<TestItemRecord> {
  const response = await apiClient.get<ResourceResponse<TestItemRecord>>(
    `${basePath}/${id}`
  )
  return response.data.data
}

/** Active departments a test item can be put under, by name. */
export async function listDepartmentOptions(): Promise<Department[]> {
  const response = await apiClient.get<ResourceResponse<Department[]>>(
    `${basePath}/department-options`
  )
  return response.data.data
}

/** Active tubes and containers an exam can be collected in, by name. */
export async function listContainerOptions(): Promise<ContainerOption[]> {
  const response = await apiClient.get<ResourceResponse<ContainerOption[]>>(
    `${basePath}/container-options`
  )
  return response.data.data
}

const toPaisa = (taka: number) => Math.round(taka * 100)
const toBp = (percent: number | undefined) =>
  percent === undefined ? null : Math.round(percent * 100)

/**
 * Form values → body (PUT takes every field each time; `code`, `kind` and the department must
 * stay the same on edit). Taka become paisa and percents basis points. Fields the kind does not
 * use are sent empty, so a hidden field never reaches the backend. `code` is the saved code (edit);
 * see `toNewTestItemPayload` for add.
 */
export function toTestItemPayload(values: TestItemOutput) {
  const isExam = values.kind === TestItemKind.Exam
  const isUrgentDelivery = values.kind === TestItemKind.UrgentDelivery
  const isConsumable = values.kind === TestItemKind.Consumable
  const discountNotAllowed =
    values.discount_not_allowed || values.discount_percent === 0

  return {
    code: values.code,
    name: values.name.trim(),
    short_name: emptyToNull(values.short_name),
    kind: values.kind,
    department_id: Number(values.department_id),
    rate: toPaisa(values.rate),
    old_rate: values.old_rate === undefined ? null : toPaisa(values.old_rate),
    discount_group: values.discount_group || null,
    discount_rate_bp: discountNotAllowed ? 0 : toBp(values.discount_percent),
    discount_not_allowed: discountNotAllowed,
    normal_delivery_hours: isExam
      ? (values.normal_delivery_hours ?? null)
      : null,
    urgent_delivery_hours: isExam
      ? (values.urgent_delivery_hours ?? null)
      : null,
    gender: isExam ? values.gender || null : null,
    urgent_min_lines: isUrgentDelivery
      ? (values.urgent_min_lines ?? null)
      : null,
    urgent_max_lines: isUrgentDelivery
      ? (values.urgent_max_lines ?? null)
      : null,
    container_item_id:
      isExam && values.container_item_id !== ""
        ? Number(values.container_item_id)
        : null,
    collect_individually: isExam && values.collect_individually,
    needle: isExam ? values.needle : "none",
    collection_count: isExam ? values.collection_count : 1,
    consumable_role: isConsumable ? values.consumable_role || null : null,
    is_active: values.is_active,
  }
}

/**
 * A new item's body: no code (the backend generates the department's next one) unless a reserved
 * code was picked, plus the form's idempotency key, so a resubmitted form returns the item
 * already saved.
 */
export function toNewTestItemPayload(
  values: TestItemOutput,
  idempotencyKey: string
) {
  return {
    ...toTestItemPayload(values),
    code: values.use_reserved_code ? values.code : null,
    idempotency_key: idempotencyKey,
  }
}

export type CreateTestItemInput = {
  values: TestItemOutput
  idempotencyKey: string
}

export async function createTestItem({
  values,
  idempotencyKey,
}: CreateTestItemInput): Promise<TestItemRecord> {
  const response = await apiClient.post<ResourceResponse<TestItemRecord>>(
    basePath,
    toNewTestItemPayload(values, idempotencyKey)
  )
  return response.data.data
}

/** A department's reserved codes no item has taken yet (`BC100`, `BC111`…), in number order. */
export async function listReservedCodeOptions(
  departmentId: number
): Promise<ReservedCodeOption[]> {
  const response = await apiClient.get<ResourceResponse<ReservedCodeOption[]>>(
    `${basePath}/reserved-code-options`,
    {
      params: { department_id: departmentId },
    }
  )
  return response.data.data
}

export type UpdateTestItemInput = { id: number; values: TestItemOutput }

/** Edits every field, the status included (activate / deactivate go through here too). */
export async function updateTestItem({
  id,
  values,
}: UpdateTestItemInput): Promise<TestItemRecord> {
  const response = await apiClient.put<ResourceResponse<TestItemRecord>>(
    `${basePath}/${id}`,
    toTestItemPayload(values)
  )
  return response.data.data
}
