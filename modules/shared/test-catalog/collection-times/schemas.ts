import { z } from "zod"

import { text, wholeNumber } from "@/lib/form-schemas"
import type { CollectionTime } from "@/modules/shared/test-catalog/collection-times/types"

/** One week, the backend's limit on `minutes_after`. */
export const MAX_MINUTES_AFTER = 10_080

/** A collection time. The backend refuses a taken name. */
export const collectionTimeSchema = z.object({
  name: text(100).min(1, "Enter the name."),
  minutes_after: wholeNumber(1, MAX_MINUTES_AFTER).optional(),
  sort_order: wholeNumber(0, 999),
  is_active: z.boolean(),
})

export type CollectionTimeValues = z.input<typeof collectionTimeSchema>

export type CollectionTimeOutput = z.output<typeof collectionTimeSchema>

export const emptyCollectionTime: CollectionTimeValues = {
  name: "",
  minutes_after: undefined,
  sort_order: 0,
  is_active: true,
}

export function collectionTimeValues(
  collectionTime: CollectionTime
): CollectionTimeOutput {
  return {
    name: collectionTime.name,
    minutes_after: collectionTime.minutes_after ?? undefined,
    sort_order: collectionTime.sort_order,
    is_active: collectionTime.is_active,
  }
}
