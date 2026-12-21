import type {
  NeedleRequirement,
  ReportType,
} from "@/modules/shared/test-catalog/enums"
import type { ReportGroup } from "@/modules/shared/test-catalog/report-groups/types"
import type { SampleType } from "@/modules/shared/test-catalog/sample-types/types"
import type { ContainerOption } from "@/modules/shared/test-catalog/test-items/types"

/** A later draw as an exam's settings show it; null anywhere means the first draw. */
export type CollectionTimeOption = {
  id: number
  name: string
  minutes_after: number | null
}

/**
 * One sample collection of a panel: an exam (`part`, possibly the panel itself at a later time),
 * collected at `collection_time`, in its own tube when `own_tube`. Each is one tube and one label.
 * `part.sample_type` and `part.container` are names, from the part's own settings.
 */
export type TestItemCollection = {
  part: {
    id: number
    code: string
    name: string
    is_active: boolean
    sample_type: string | null
    container: string | null
  }
  collection_time: CollectionTimeOption | null
  own_tube: boolean
}

/**
 * An exam's Additional Settings (backend `ExamSettingsResource`), one block per tab. `is_panel`:
 * it has sample collections (legacy "Panel Item"), so its tubes come from them. `counts` and
 * `preview` (the needles and tubes Add Vacuette puts on a bill for one adult order) follow the
 * saved settings.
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
  }
  vacuette: {
    container: ContainerOption | null
    collect_individually: boolean
    needle: NeedleRequirement
    collection_time: CollectionTimeOption | null
  }
  collections: TestItemCollection[]
  counts: {
    sample_collections: number
    labels: number
    collection_times: number
  }
  preview: {
    needles: number
    containers: (ContainerOption & { quantity: number })[]
  }
}
