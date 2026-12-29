/** Mirrors the backend `Modules\Shared\Printing\Enums\BarcodeLabelType`. Values must match exactly. */
export const BarcodeLabelType = {
  Barcode: "barcode",
  Label: "label",
} as const
export type BarcodeLabelType =
  (typeof BarcodeLabelType)[keyof typeof BarcodeLabelType]

export const barcodeLabelTypeLabels: Record<BarcodeLabelType, string> = {
  barcode: "Barcode",
  label: "Label",
}
