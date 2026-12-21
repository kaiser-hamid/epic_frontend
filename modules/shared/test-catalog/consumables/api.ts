import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import { ConsumableType } from "@/modules/shared/test-catalog/enums"
import type { ConsumableOutput } from "@/modules/shared/test-catalog/consumables/schemas"
import type {
  ConsumableFilters,
  ConsumableRecord,
  ConsumableReservedCodeOption,
} from "@/modules/shared/test-catalog/consumables/types"

const basePath = "/api/catalog/consumables"

export type ConsumableListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: ConsumableFilters
}

/** The consumables, deleted ones left out, by name unless `sort` says otherwise. */
export async function listConsumables(
  params: ConsumableListParams
): Promise<PaginatedResponse<ConsumableRecord>> {
  const response = await apiClient.get<PaginatedResponse<ConsumableRecord>>(
    basePath,
    { params }
  )
  return response.data
}

/** A type's reserved codes no item has taken yet (`CNT100`, `CNT111`…), in number order. */
export async function listConsumableReservedCodeOptions(
  type: ConsumableType
): Promise<ConsumableReservedCodeOption[]> {
  const response = await apiClient.get<
    ResourceResponse<ConsumableReservedCodeOption[]>
  >(`${basePath}/reserved-code-options`, {
    params: { consumable_type: type },
  })
  return response.data.data
}

/**
 * Form values → body (PUT takes every field each time; the type must stay the same on edit, and
 * the code is ignored). Taka become paisa; only a needle is sent as the child one.
 */
export function toConsumablePayload(values: ConsumableOutput) {
  return {
    consumable_type: values.consumable_type,
    is_child:
      values.consumable_type === ConsumableType.Needle && values.is_child,
    name: values.name.trim(),
    rate: Math.round(values.rate * 100),
    is_active: values.is_active,
  }
}

export type CreateConsumableInput = {
  values: ConsumableOutput
  idempotencyKey: string
}

/**
 * No code (the backend generates the type's next one: `CNT003`, `NDL011`) unless a reserved code
 * was picked, plus the form's idempotency key, so a resubmitted form returns the item already
 * saved.
 */
export async function createConsumable({
  values,
  idempotencyKey,
}: CreateConsumableInput): Promise<ConsumableRecord> {
  const response = await apiClient.post<ResourceResponse<ConsumableRecord>>(
    basePath,
    {
      ...toConsumablePayload(values),
      code: values.use_reserved_code ? values.code : null,
      idempotency_key: idempotencyKey,
    }
  )
  return response.data.data
}

export type UpdateConsumableInput = { id: number; values: ConsumableOutput }

/** Edits every field, the status included (activate / deactivate go through here too). */
export async function updateConsumable({
  id,
  values,
}: UpdateConsumableInput): Promise<ConsumableRecord> {
  const response = await apiClient.put<ResourceResponse<ConsumableRecord>>(
    `${basePath}/${id}`,
    toConsumablePayload(values)
  )
  return response.data.data
}
