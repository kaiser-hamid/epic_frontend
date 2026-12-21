import type { Gender } from "@/modules/shared/patient/enums"
import type { Department } from "@/modules/shared/test-catalog/departments/types"
import type {
  ConsumableType,
  DiscountGroup,
  TestItemKind,
  TestType,
} from "@/modules/shared/test-catalog/enums"

/**
 * A tube or needle an exam is (or can be) collected with (backend `ServiceItemOptionResource`):
 * `is_child` marks the child (butterfly) needle; `is_active` its catalog status.
 */
export type ServiceItemOption = {
  id: number
  code: string
  name: string
  consumable_type: ConsumableType | null
  is_child: boolean
  is_active: boolean
}

/** A department's reserved (VIP) code no item has taken yet, e.g. `BC100`. */
export type ReservedCodeOption = {
  code: string
}

/**
 * A test item of the catalog, shown as an "Exam" (backend `TestItemRecordResource`). Money is
 * integer paisa (`rate`, `old_rate`); `discount_rate_bp` is basis points
 * (null = follows the bill's discount policy). `discount_not_allowed`: never discounted on a bill;
 * the backend keeps it in step with `discount_rate_bp` 0.
 * `test_type` and `opens_record` come from the department. Only exams have delivery hours and a
 * gender (their sample, report and collection settings are their Additional Settings, see
 * `settings/types.ts`); only urgent delivery items an urgent line range; only consumables a type
 * (and `is_child`, the child needle).
 * `code` and `kind` never change.
 */
export type TestItemRecord = {
  id: number
  code: string
  name: string
  short_name: string | null
  kind: TestItemKind
  department: Department
  department_name: string
  test_type: TestType
  opens_record: boolean
  rate: number
  old_rate: number | null
  discount_group: DiscountGroup | null
  discount_rate_bp: number | null
  discount_not_allowed: boolean
  normal_delivery_hours: number | null
  urgent_delivery_hours: number | null
  gender: Gender | null
  urgent_min_lines: number | null
  urgent_max_lines: number | null
  consumable_type: ConsumableType | null
  is_child: boolean
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/catalog/test-items`. */
export type TestItemFilters = {
  /** Code, name or short name (partial). */
  search?: string | null
  department_id?: number | null
  test_type?: TestType | null
  kind?: TestItemKind | null
  is_active?: boolean | null
}

/** Sorts the backend allows (default `name`). */
export const testItemSortableColumns = [
  "code",
  "name",
  "rate",
  "department_name",
] as const
