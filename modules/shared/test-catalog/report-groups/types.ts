/**
 * A report group of the test catalog (backend `ReportGroupResource`): the exams of one bill in the
 * same group print on one report page, under `report_header` ("BIOCHEMISTRY REPORT").
 * `test_items_count` is sent by the list only.
 */
export type ReportGroup = {
  id: number
  name: string
  report_header: string | null
  sort_order: number
  is_active: boolean
  test_items_count?: number
  created_at: string | null
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/catalog/report-groups`. */
export type ReportGroupFilters = {
  /** Name or report header (partial). */
  search?: string | null
  is_active?: boolean | null
}

/** Sorts the backend allows (default `sort_order`, then name). */
export const reportGroupSortableColumns = ["sort_order", "name"] as const
