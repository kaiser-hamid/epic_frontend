/**
 * A collection time of the test catalog (backend `CollectionTimeResource`): a later draw, such as
 * "2 hrs after 75 gm glucose". The first draw is no collection time (null). Each collection time
 * of a bill takes its own needle. `minutes_after` (after the first draw) is a guide for the
 * phlebotomist only.
 */
export type CollectionTime = {
  id: number
  name: string
  minutes_after: number | null
  sort_order: number
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/catalog/collection-times`. */
export type CollectionTimeFilters = {
  /** Name (partial). */
  search?: string | null
  is_active?: boolean | null
}

/** Sorts the backend allows (default `sort_order`, then name). */
export const collectionTimeSortableColumns = ["sort_order", "name"] as const
