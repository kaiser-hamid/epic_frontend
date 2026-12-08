import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import type { DepartmentOutput } from "@/modules/shared/test-catalog/departments/schemas"
import type {
  Department,
  DepartmentFilters,
} from "@/modules/shared/test-catalog/departments/types"

const basePath = "/api/catalog/departments"

export type DepartmentListParams = Omit<ListParams, "filter" | "include"> & {
  filter?: DepartmentFilters
}

/** The test catalog's departments with their item counts, by name unless `sort` says otherwise. */
export async function listDepartments(
  params: DepartmentListParams
): Promise<PaginatedResponse<Department>> {
  const response = await apiClient.get<PaginatedResponse<Department>>(
    basePath,
    { params }
  )
  return response.data
}

/** Form values → body. The backend takes every field each time (PUT); the codes must stay the same on edit. */
export function toDepartmentPayload(values: DepartmentOutput) {
  return {
    code: values.code.trim(),
    numbering_code: values.numbering_code.trim().toUpperCase(),
    name: values.name.trim(),
    test_type: values.test_type,
    kind: values.kind,
    is_active: values.is_active,
  }
}

export async function createDepartment(
  values: DepartmentOutput
): Promise<Department> {
  const response = await apiClient.post<ResourceResponse<Department>>(
    basePath,
    toDepartmentPayload(values)
  )
  return response.data.data
}

export type UpdateDepartmentInput = { id: number; values: DepartmentOutput }

/** Edits every field, the status included (activate / deactivate go through here too). */
export async function updateDepartment({
  id,
  values,
}: UpdateDepartmentInput): Promise<Department> {
  const response = await apiClient.put<ResourceResponse<Department>>(
    `${basePath}/${id}`,
    toDepartmentPayload(values)
  )
  return response.data.data
}
