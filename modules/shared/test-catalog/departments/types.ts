import type {
  DepartmentKind,
  TestType,
} from "@/modules/shared/test-catalog/enums"

/**
 * A department of the test catalog (backend `DepartmentResource`): Test Type › Department › Test
 * Item. `kind` `process` = its items open the test type module's record (a Blood Bank case),
 * `charge` = billed only. `test_items_count` is sent by the department list only. Once it has
 * test items, its test type and kind are fixed.
 */
export type Department = {
  id: number
  code: string
  /** Two letters that start its exam codes (`BC` → `BC001`). */
  numbering_code: string
  name: string
  test_type: TestType
  kind: DepartmentKind
  is_active: boolean
  test_items_count?: number
  created_at: string | null
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/catalog/departments`. */
export type DepartmentFilters = {
  /** Code or name (partial). */
  search?: string | null
  test_type?: TestType | null
  is_active?: boolean | null
}

/** Sorts the backend allows (default `name`). */
export const departmentSortableColumns = ["code", "name"] as const
