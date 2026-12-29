import { z } from "zod"

import { optionalEnum, text } from "@/lib/form-schemas"
import type { BarcodeLabel } from "@/modules/shared/printing/barcode-labels/types"
import { BarcodeLabelType } from "@/modules/shared/printing/enums"

/**
 * A barcode or label design. `ezpx` is the EZPL command text, not GoLabel's own project file: it
 * must open the label (a `^L` line) and end it (a last `E` line), or the printer prints nothing.
 * Mirrors the backend `BarcodeLabelData`.
 */
export const barcodeLabelSchema = z.object({
  code: text(50)
    .min(1, "Enter the code.")
    .regex(/^[a-z0-9_]*$/, "Only small letters, numbers and underscores."),
  name: text(150).min(1, "Enter the name."),
  type: optionalEnum(BarcodeLabelType).refine(
    (value) => value !== "",
    "Select the type."
  ),
  ezpx: text(20_000)
    .min(1, "Enter the EZPL code.")
    .refine(
      (value) => value === "" || /^\^L\s*$[^]*^E(?![^])/m.test(value),
      "This is not a complete EZPL design: it needs a ^L line and must end with an E line."
    ),
})

/** The form state (`type` "" until chosen). */
export type BarcodeLabelValues = z.input<typeof barcodeLabelSchema>

export type BarcodeLabelOutput = z.output<typeof barcodeLabelSchema>

export const emptyBarcodeLabel: BarcodeLabelValues = {
  code: "",
  name: "",
  type: "",
  ezpx: "",
}

/** The edit form's values for a saved design. */
export function barcodeLabelValues(label: BarcodeLabel): BarcodeLabelValues {
  return {
    code: label.code,
    name: label.name,
    type: label.type.value,
    ezpx: label.ezpx,
  }
}
