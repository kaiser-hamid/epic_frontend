/**
 * A sample type of the test catalog (backend `SampleTypeResource`): what an exam's sample is
 * (Blood, Urine, Sputum). Exams of different sample types never share a tube. `code` (`S0001`) is
 * generated on add and never changes. `test_items_count` is sent by the list only.
 */
export type SampleType = {
  id: number
  code: string
  name: string
  is_active: boolean
  test_items_count?: number
  created_at: string | null
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/catalog/sample-types`. */
export type SampleTypeFilters = {
  /** Code or name (partial). */
  search?: string | null
  is_active?: boolean | null
}

/** Sorts the backend allows (default `name`). */
export const sampleTypeSortableColumns = ["code", "name"] as const
