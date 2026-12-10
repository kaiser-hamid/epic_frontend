import { z } from "zod"

import { text, wholeNumber } from "@/lib/form-schemas"
import type { UrgentDeliveryItemRecord } from "@/modules/shared/test-catalog/urgent-delivery-items/types"

/** Most taka an urgent delivery rate may be: its code keeps three digits (`DC999`). */
export const MAX_URGENT_DELIVERY_TAKA = 999

/**
 * An urgent delivery item. The rate is typed in whole taka (`api.ts` sends paisa) and makes the
 * code, so it is set on add only. `urgent_max_lines` empty = no upper limit.
 */
export const urgentDeliveryItemSchema = z
  .object({
    name: text(255).min(1, "Enter the name."),
    rate: wholeNumber(1, MAX_URGENT_DELIVERY_TAKA),
    urgent_min_lines: wholeNumber(1, 99),
    urgent_max_lines: wholeNumber(1, 99).optional(),
    is_active: z.boolean(),
  })
  .refine(
    (values) =>
      values.urgent_max_lines === undefined ||
      values.urgent_max_lines >= values.urgent_min_lines,
    {
      path: ["urgent_max_lines"],
      message: "The maximum cannot be less than the minimum.",
    }
  )

/** The form state (empty numbers `undefined`). */
export type UrgentDeliveryItemValues = z.input<typeof urgentDeliveryItemSchema>

export type UrgentDeliveryItemOutput = z.output<typeof urgentDeliveryItemSchema>

export const emptyUrgentDeliveryItem: UrgentDeliveryItemValues = {
  name: "",
  rate: undefined as unknown as number,
  urgent_min_lines: undefined as unknown as number,
  urgent_max_lines: undefined,
  is_active: true,
}

/** The edit form's values for a saved item. */
export function urgentDeliveryItemValues(
  item: UrgentDeliveryItemRecord
): UrgentDeliveryItemOutput {
  return {
    name: item.name,
    rate: item.rate / 100,
    urgent_min_lines: item.urgent_min_lines,
    urgent_max_lines: item.urgent_max_lines ?? undefined,
    is_active: item.is_active,
  }
}

/**
 * The code the backend gives an item of this rate: `DC` + the taka, three digits (50 → `DC050`).
 * Shown on the add form as a preview only; the backend decides.
 */
export function urgentDeliveryCode(rateInTaka: number | undefined): string {
  if (
    rateInTaka === undefined ||
    !Number.isInteger(rateInTaka) ||
    rateInTaka < 1
  ) {
    return "DC…"
  }
  return `DC${String(rateInTaka).padStart(3, "0")}`
}

/** "Exactly 1", "2 to 4", "3 or more": how many urgent exam lines the item allows. */
export function urgentLinesLabel(min: number, max: number | null): string {
  if (max === null) {
    return `${min} or more`
  }
  return min === max ? `Exactly ${min}` : `${min} to ${max}`
}
