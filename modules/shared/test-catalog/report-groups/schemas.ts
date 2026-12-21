import { z } from "zod"

import { text, wholeNumber } from "@/lib/form-schemas"
import type { ReportGroup } from "@/modules/shared/test-catalog/report-groups/types"

/** A report group. The backend refuses a taken name. */
export const reportGroupSchema = z.object({
  name: text(100).min(1, "Enter the name."),
  report_header: text(150),
  sort_order: wholeNumber(0, 999),
  is_active: z.boolean(),
})

export type ReportGroupValues = z.input<typeof reportGroupSchema>

export type ReportGroupOutput = z.output<typeof reportGroupSchema>

export const emptyReportGroup: ReportGroupValues = {
  name: "",
  report_header: "",
  sort_order: 0,
  is_active: true,
}

export function reportGroupValues(reportGroup: ReportGroup): ReportGroupOutput {
  return {
    name: reportGroup.name,
    report_header: reportGroup.report_header ?? "",
    sort_order: reportGroup.sort_order,
    is_active: reportGroup.is_active,
  }
}
