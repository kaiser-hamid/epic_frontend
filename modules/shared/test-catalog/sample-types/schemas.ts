import { z } from "zod"

import { text } from "@/lib/form-schemas"
import type { SampleType } from "@/modules/shared/test-catalog/sample-types/types"

/** A sample type. Its code is generated on add (`S0001`); the backend refuses a taken name. */
export const sampleTypeSchema = z.object({
  name: text(100).min(1, "Enter the name."),
  is_active: z.boolean(),
})

export type SampleTypeValues = z.input<typeof sampleTypeSchema>

export type SampleTypeOutput = z.output<typeof sampleTypeSchema>

export const emptySampleType: SampleTypeValues = { name: "", is_active: true }

export function sampleTypeValues(sampleType: SampleType): SampleTypeOutput {
  return { name: sampleType.name, is_active: sampleType.is_active }
}
