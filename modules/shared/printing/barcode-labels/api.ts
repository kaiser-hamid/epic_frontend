import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import type { BarcodeLabelOutput } from "@/modules/shared/printing/barcode-labels/schemas"
import type {
  BarcodeLabel,
  BarcodeLabelFilters,
} from "@/modules/shared/printing/barcode-labels/types"

const basePath = "/api/printing/barcode-labels"

export type BarcodeLabelListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: BarcodeLabelFilters
}

/** The designs, deleted ones left out, by name unless `sort` says otherwise. */
export async function listBarcodeLabels(
  params: BarcodeLabelListParams
): Promise<PaginatedResponse<BarcodeLabel>> {
  const response = await apiClient.get<PaginatedResponse<BarcodeLabel>>(
    basePath,
    { params }
  )
  return response.data
}

export async function createBarcodeLabel(
  values: BarcodeLabelOutput
): Promise<BarcodeLabel> {
  const response = await apiClient.post<ResourceResponse<BarcodeLabel>>(
    basePath,
    values
  )
  return response.data.data
}

export type UpdateBarcodeLabelInput = { id: number; values: BarcodeLabelOutput }

/** Edits every field (PUT). The next print uses the saved design. */
export async function updateBarcodeLabel({
  id,
  values,
}: UpdateBarcodeLabelInput): Promise<BarcodeLabel> {
  const response = await apiClient.put<ResourceResponse<BarcodeLabel>>(
    `${basePath}/${id}`,
    values
  )
  return response.data.data
}

/** Soft delete; refused (`BARCODE_LABEL_IN_USE`) for a design the application prints. */
export async function deleteBarcodeLabel(id: number): Promise<void> {
  await apiClient.delete(`${basePath}/${id}`)
}
