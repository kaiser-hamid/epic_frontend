import { z } from "zod"

import { optionalEnum, text } from "@/lib/form-schemas"
import { ConsumableType } from "@/modules/shared/test-catalog/enums"
import type { ConsumableRecord } from "@/modules/shared/test-catalog/consumables/types"

/** Most taka a rate may be (the backend's limit, 100,000,000 paisa). */
const MAX_TAKA = 1_000_000

/**
 * A consumable. `consumable_type` ("" until chosen) is set on add only, as it gives the code
 * prefix; `is_child` (needles only) marks the child (butterfly) needle. The rate is typed in taka
 * (`api.ts` sends paisa). On add the backend generates the code (`CNT003`, `NDL011`) unless
 * `use_reserved_code` is ticked and one of the type's free reserved codes is picked as `code`.
 */
export const consumableSchema = z
  .object({
    consumable_type: optionalEnum(ConsumableType).refine(
      (value) => value !== "",
      "Select the type."
    ),
    is_child: z.boolean(),
    name: text(255).min(1, "Enter the name."),
    rate: z
      .number({ error: "Enter the amount." })
      .min(0, "At least 0.")
      .max(MAX_TAKA, `At most ${MAX_TAKA}.`),
    is_active: z.boolean(),
    use_reserved_code: z.boolean(),
    code: z.string(),
  })
  .refine((values) => !values.use_reserved_code || values.code !== "", {
    path: ["code"],
    message: "Select the reserved code.",
  })

/** The form state (`consumable_type` "" until chosen, an empty rate `undefined`). */
export type ConsumableValues = z.input<typeof consumableSchema>

export type ConsumableOutput = z.output<typeof consumableSchema>

export const emptyConsumable: ConsumableValues = {
  consumable_type: "",
  is_child: false,
  name: "",
  rate: undefined as unknown as number,
  is_active: true,
  use_reserved_code: false,
  code: "",
}

/** The edit form's values for a saved consumable. */
export function consumableValues(item: ConsumableRecord): ConsumableOutput {
  return {
    consumable_type: item.consumable_type,
    is_child: item.is_child,
    name: item.name,
    rate: item.rate / 100,
    is_active: item.is_active,
    use_reserved_code: false,
    code: item.code,
  }
}
