import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import { emptyToNull } from "@/lib/utils"
import type { MarketingList } from "@/modules/shared/billing/discount-references/lists"
import type { DiscountReferenceValues } from "@/modules/shared/billing/discount-references/schemas"
import type {
  DiscountReferenceFilters,
  DiscountReferenceRecord,
} from "@/modules/shared/billing/discount-references/types"

const basePath = "/api/marketing"

export type DiscountReferenceListParams = Omit<
  ListParams,
  "filter" | "include"
> & {
  filter?: DiscountReferenceFilters
}

/** One Marketing > Discount Beneficiaries list, deleted entries left out. Sorted by name unless `sort` says otherwise. */
export async function listDiscountReferences(
  list: MarketingList,
  params: DiscountReferenceListParams
): Promise<PaginatedResponse<DiscountReferenceRecord>> {
  const response = await apiClient.get<
    PaginatedResponse<DiscountReferenceRecord>
  >(`${basePath}/${list.slug}`, { params })
  return response.data
}

/**
 * Form values → body. The backend takes every field each time (PUT); `kind` only on lists with
 * kinds. The code is never sent: the backend generates it on create.
 */
export function toDiscountReferencePayload(
  list: MarketingList,
  values: DiscountReferenceValues
) {
  return {
    name: values.name.trim(),
    kind: list.kinds ? values.kind : null,
    scope: list.scopes ? values.scope : null,
    address: emptyToNull(values.address),
    phone: emptyToNull(values.phone),
    is_active: values.is_active,
  }
}

export type CreateDiscountReferenceInput = {
  list: MarketingList
  values: DiscountReferenceValues
}

export async function createDiscountReference({
  list,
  values,
}: CreateDiscountReferenceInput): Promise<DiscountReferenceRecord> {
  const response = await apiClient.post<
    ResourceResponse<DiscountReferenceRecord>
  >(`${basePath}/${list.slug}`, toDiscountReferencePayload(list, values))
  return response.data.data
}

export type UpdateDiscountReferenceInput = CreateDiscountReferenceInput & {
  id: number
}

/** Edits every field, the status included (activate / deactivate go through here too). */
export async function updateDiscountReference({
  list,
  id,
  values,
}: UpdateDiscountReferenceInput): Promise<DiscountReferenceRecord> {
  const response = await apiClient.put<
    ResourceResponse<DiscountReferenceRecord>
  >(`${basePath}/${list.slug}/${id}`, toDiscountReferencePayload(list, values))
  return response.data.data
}

export type DeleteDiscountReferenceInput = {
  list: MarketingList
  id: number
}

/** Refused (`DISCOUNT_REFERENCE_IN_USE`) once a bill names the entry. 204. */
export async function deleteDiscountReference({
  list,
  id,
}: DeleteDiscountReferenceInput): Promise<void> {
  await apiClient.delete(`${basePath}/${list.slug}/${id}`)
}
