import type { ConsumableRole } from "@/modules/shared/test-catalog/enums"

/**
 * A consumable (backend `ConsumableResource`): a needle, tube or container a bill's Add Vacuette
 * adds. `consumable_role` is its type and gives its code prefix (`CNT011`, `NDL011`), so neither
 * ever changes. `rate` is integer paisa.
 */
export type ConsumableRecord = {
  id: number
  code: string
  name: string
  consumable_role: ConsumableRole
  rate: number
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** A role's reserved code no item has taken yet, e.g. `CNT100`. */
export type ConsumableReservedCodeOption = {
  code: string
}

/** Filters the backend allows on `GET /api/catalog/consumables`. */
export type ConsumableFilters = {
  /** Code or name (partial). */
  search?: string | null
  consumable_role?: ConsumableRole | null
  is_active?: boolean | null
}

/** Sorts the backend allows (default `name`). */
export const consumableSortableColumns = ["code", "name", "rate"] as const
