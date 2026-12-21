import type { ConsumableType } from "@/modules/shared/test-catalog/enums"

/**
 * A consumable (backend `ConsumableResource`): a tube or needle a bill's Add Vacuette adds.
 * `consumable_type` gives its code prefix (`CNT011`, `NDL011`), so neither ever changes;
 * `is_child` marks the child (butterfly) needle. `rate` is integer paisa.
 */
export type ConsumableRecord = {
  id: number
  code: string
  name: string
  consumable_type: ConsumableType
  is_child: boolean
  rate: number
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** A type's reserved code no item has taken yet, e.g. `CNT100`. */
export type ConsumableReservedCodeOption = {
  code: string
}

/** Filters the backend allows on `GET /api/catalog/consumables`. */
export type ConsumableFilters = {
  /** Code or name (partial). */
  search?: string | null
  consumable_type?: ConsumableType | null
  is_child?: boolean | null
  is_active?: boolean | null
}

/** Sorts the backend allows (default `name`). */
export const consumableSortableColumns = ["code", "name", "rate"] as const
