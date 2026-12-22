import type { ReportType } from "@/modules/shared/test-catalog/enums"
import type { ReportGroup } from "@/modules/shared/test-catalog/report-groups/types"
import type { SampleType } from "@/modules/shared/test-catalog/sample-types/types"
import type { ServiceItemOption } from "@/modules/shared/test-catalog/test-items/types"

/**
 * One sample collection (legacy Extra Exam row): an exam (`part`, possibly this exam itself),
 * collected at `sequence` (legacy SCN, 1 = the first draw, up to the exam's number of collection
 * times), in its own tube when `own_tube` (legacy SCI). An inactive row (`is_active` false) is kept
 * but ignored. `part.sample_type` and `part.tubes` are names, from the part's own settings (its
 * active tubes; none = the patient brings the sample); `part.is_active` is the exam's own status.
 */
export type TestItemCollection = {
  part: {
    id: number
    code: string
    name: string
    is_active: boolean
    sample_type: string | null
    tubes: string[]
  }
  sequence: number
  own_tube: boolean
  is_active: boolean
}

/**
 * One service item of an exam (legacy Default Service row): a tube or needle it is collected
 * with; an inactive row (`is_active` false) is kept but ignored.
 */
export type TestItemServiceItem = {
  item: ServiceItemOption
  is_active: boolean
}

/** A needle or tube one order of the exam adds, and how many. */
export type PreviewLine = {
  id: number
  code: string
  name: string
  quantity: number
}

/**
 * An exam's Additional Settings (backend `ExamSettingsResource`), one block per tab. `is_panel`:
 * its active sample collections list other exams (legacy "Panel Item"), so its tubes and needles
 * come from them. No active tube in `vacuette.service_items`: the patient brings the sample.
 * `counts` (one sample collection and label per LAB No) and `preview` (the needles and tubes Add
 * Vacuette puts on a bill for one adult order) follow the saved settings.
 */
export type TestItemSettings = {
  id: number
  code: string
  name: string
  short_name: string | null
  department: { id: number; name: string }
  is_active: boolean
  is_panel: boolean
  sample_report: {
    sample_type: SampleType | null
    report_type: ReportType
    report_group: ReportGroup | null
    min_collection_volume: string | null
    collection_instructions: string | null
  }
  vacuette: {
    collect_individually: boolean
    collect_needle_individually: boolean
    /** Null: nothing is collected (no tube, needle or LAB No). */
    collection_times: number | null
    service_items: TestItemServiceItem[]
  }
  collections: TestItemCollection[]
  counts: {
    sample_collections: number
    labels: number
    collection_times: number
  }
  preview: {
    needles: PreviewLine[]
    tubes: PreviewLine[]
  }
}
