import { z } from "zod"

import { text } from "@/lib/form-schemas"
import { CorporateScope } from "@/modules/shared/billing/enums"
import type { MarketingList } from "@/modules/shared/billing/discount-references/lists"
import type { DiscountReferenceRecord } from "@/modules/shared/billing/discount-references/types"

/** A mobile or a landline number: digits, spaces and dashes, an optional leading `+`. */
export const REFERENCE_PHONE = /^\+?[0-9][0-9\- ]{4,19}$/

/**
 * An entry of a Marketing > Discount Beneficiaries list. `kind` ("" when not chosen) is required on the lists
 * with kinds and ignored on the others; `scope` (what a corporate is engaged for) likewise on the
 * corporates list only. The code is not part of it: the backend generates it on
 * create (`COR0001`) and it never changes.
 */
export function discountReferenceSchema(list: MarketingList) {
  return z
    .object({
      name: text(150).min(1, "Enter the name."),
      kind: z.string(),
      scope: z.string(),
      address: text(255),
      phone: z
        .string()
        .trim()
        .refine(
          (value) => value === "" || REFERENCE_PHONE.test(value),
          "Enter a mobile or landline number."
        ),
      is_active: z.boolean(),
    })
    .superRefine((values, context) => {
      if (list.kinds && !(values.kind in list.kinds)) {
        context.addIssue({
          code: "custom",
          path: ["kind"],
          message: "Select the kind.",
        })
      }
      if (list.scopes && !(values.scope in list.scopes)) {
        context.addIssue({
          code: "custom",
          path: ["scope"],
          message: "Choose what the corporate is engaged for.",
        })
      }
    })
}

export type DiscountReferenceValues = z.infer<
  ReturnType<typeof discountReferenceSchema>
>

export const emptyDiscountReference: DiscountReferenceValues = {
  name: "",
  kind: "",
  scope: "",
  address: "",
  phone: "",
  is_active: true,
}

/** A new entry's form values: a new corporate is engaged for the discount unless changed. */
export function newDiscountReference(
  list: MarketingList
): DiscountReferenceValues {
  return {
    ...emptyDiscountReference,
    scope: list.scopes ? CorporateScope.Discount : "",
  }
}

/** The edit form's values for a saved entry. */
export function discountReferenceValues(
  record: DiscountReferenceRecord
): DiscountReferenceValues {
  return {
    name: record.name,
    kind: record.kind?.value ?? "",
    scope: record.scope?.value ?? "",
    address: record.address ?? "",
    phone: record.phone ?? "",
    is_active: record.is_active,
  }
}
