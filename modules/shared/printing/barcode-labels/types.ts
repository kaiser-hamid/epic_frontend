import type { BarcodeLabelType } from "@/modules/shared/printing/enums"

/** A GoDEX barcode or label design (backend `BarcodeLabelResource`). */
export type BarcodeLabel = {
  id: number
  code: string
  name: string
  type: { value: BarcodeLabelType; label: string }
  /** The EZPL printer commands, lines ending in CRLF, with their `^V00`… variables. */
  ezpx: string
  /** The application prints this design: its code is fixed and it cannot be deleted. */
  is_in_use: boolean
  created_at: string | null
  updated_at: string | null
}

/** Filters the backend allows on `GET /api/printing/barcode-labels`. */
export type BarcodeLabelFilters = {
  /** Code or name (partial). */
  search?: string | null
  type?: BarcodeLabelType | null
}

/** Sorts the backend allows (default `name`). */
export const barcodeLabelSortableColumns = [
  "code",
  "name",
  "type",
  "updated_at",
] as const
