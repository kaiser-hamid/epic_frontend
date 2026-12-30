import type { LabSampleStatus } from "@/modules/lab/enums"
import type { Gender } from "@/modules/shared/patient/enums"

type Named = { id: number; name: string }
type Coded = { id: number; code: string; name: string }

/** A catalog exam on a tube (`short_name` is what the label prints). */
export type LabExam = Coded & { short_name: string | null }

/**
 * One exam in a sample. `exam` is the billed exam; for a panel's sample collection (`is_chunk`,
 * e.g. GTT's 2-hour glucose) `part` is the exam collected in this sample. `part` carries what the
 * phlebotomist is shown (set on the exam's Sample & Report settings).
 */
export type LabSampleTest = {
  id: number
  billing_item_id: number
  exam: LabExam
  part: LabExam & {
    min_collection_volume: string | null
    collection_instructions: string | null
  }
  /** The exam's own delivery time on the bill; null: the bill's delivery time applies. */
  delivery_at: string | null
  is_chunk: boolean
}

/** A sample (Lab No) of a bill, numbered at billing. */
export type LabSample = {
  id: number
  /** The bill's lab order (labels are printed per order). */
  order_id: number
  lab_no: string
  status: LabSampleStatus
  department: Named
  sample_type: Coded | null
  /** Null: the patient brought the sample; its Lab No label is stuck on their container. */
  tube: Coded | null
  /** The collection sequence (legacy SCN): 1 = the first draw, 2, 3… later draws. */
  sequence: number
  own_tube: boolean
  /** The tube a Split took this one off (Sample Collection only). */
  split_from_lab_no?: string | null
  created_at: string
  collected_at: string | null
  collected_by: Named | null
  tests: LabSampleTest[]
}

export type LabPatient = {
  id: number
  patient_no: string
  name: string
  gender: Gender | null
  age_label: string | null
  phone: string | null
}

/** A tube on a bill's Sample Collection screen. */
export type CollectionSample = LabSample & {
  /** One of its exams is billed for urgent delivery. */
  is_urgent: boolean
  label_print_count: number
  /** The printer commands of a label just printed (Collect, Label); null otherwise. */
  label_command: string | null
}

/** `GET /api/lab/sample-collection`: a bill's samples, by sequence (first draw first). */
export type LabSampleCollection = {
  order: { id: number; status: "open" | "cancelled" }
  invoice: {
    id: number
    invoice_no: string
    status: string
    billed_at: string
    delivery_at: string | null
    referred_by: string | null
    remarks: string | null
  }
  patient: LabPatient | null
  samples: CollectionSample[]
}

/** A row of the Not Collected list. */
export type LabSampleRow = LabSample & {
  invoice_no: string | null
  patient: LabPatient | null
  is_urgent: boolean
}

/** A row of the Collected list: an invoice the user collected a tube of, with the last time. */
export type CollectedInvoiceRow = {
  order_id: number
  invoice_no: string | null
  patient: LabPatient | null
  collected_at: string
}

/** Filters the backend allows on `GET /api/lab/collected-invoices`. */
export type CollectedInvoiceFilters = {
  /** Exact, for a label barcode scan. */
  lab_no?: string | null
  invoice_no?: string | null
  collected_from?: string | null
  collected_to?: string | null
}

export const collectedInvoiceSortableColumns = ["collected_at"] as const

/** Filters the backend allows on `GET /api/lab/samples`. */
export type LabSampleFilters = {
  status?: LabSampleStatus | null
  /** Exact, for a label barcode scan. */
  lab_no?: string | null
  invoice_no?: string | null
  department_id?: number | null
  urgent?: boolean | null
  billed_from?: string | null
  billed_to?: string | null
  collected_from?: string | null
  collected_to?: string | null
}

export const labSampleSortableColumns = [
  "lab_no",
  "created_at",
  "collected_at",
] as const
