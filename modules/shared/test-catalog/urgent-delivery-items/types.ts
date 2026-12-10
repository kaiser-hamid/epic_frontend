/**
 * An urgent delivery item (backend `UrgentDeliveryItemResource`): the charge a bill carries when it
 * has urgent exam lines, allowing `urgent_min_lines` to `urgent_max_lines` of them (null = no upper
 * limit). `rate` is integer paisa. Its code is `DC` + its rate in taka (`DC050`), so neither ever
 * changes.
 */
export type UrgentDeliveryItemRecord = {
  id: number
  code: string
  name: string
  rate: number
  urgent_min_lines: number
  urgent_max_lines: number | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/catalog/urgent-delivery-items`. */
export type UrgentDeliveryItemFilters = {
  /** Code or name (partial). */
  search?: string | null
  is_active?: boolean | null
}

/** Sorts the backend allows (default `urgent_min_lines`, then rate). */
export const urgentDeliveryItemSortableColumns = [
  "code",
  "name",
  "rate",
  "urgent_min_lines",
] as const
