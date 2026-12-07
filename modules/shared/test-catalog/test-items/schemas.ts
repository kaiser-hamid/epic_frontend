import { z } from "zod"

import { optionalEnum, text, wholeNumber } from "@/lib/form-schemas"
import { Gender } from "@/modules/shared/patient/enums"
import {
  ConsumableRole,
  DiscountGroup,
  NeedleRequirement,
  TestItemKind,
} from "@/modules/shared/test-catalog/enums"
import type { TestItemRecord } from "@/modules/shared/test-catalog/test-items/types"

/** Letters and digits, then also `-`, `_`, `.` or `/` (`HAEM-001`, `D001`). Mirrors the backend rule. */
export const TEST_ITEM_CODE = /^[A-Za-z0-9][A-Za-z0-9\-_./]*$/

/** Most taka a rate may be (the backend's limit, 100,000,000 paisa). */
const MAX_TAKA = 1_000_000

const taka = z
  .number({ error: "Enter the amount." })
  .min(0, "At least 0.")
  .max(MAX_TAKA, `At most ${MAX_TAKA}.`)

const percent = z
  .number({ error: "Enter a percent." })
  .min(0, "At least 0.")
  .max(100, "At most 100.")

/**
 * The test item form ("Exam" on screen). Money is typed in taka (`rate`, `old_rate`) and rates in
 * percent (`vat_percent`, `discount_percent`); `api.ts` sends paisa and basis points. The
 * department and container are picked by id as strings ("" = none). Fields the kind does not
 * use are hidden and sent empty; the backend checks the catalog rules (container, needle roles,
 * taken code) and puts its errors on the fields.
 */
export const testItemSchema = z
  .object({
    code: text(30)
      .min(1, "Enter the code.")
      .regex(TEST_ITEM_CODE, "Use letters, digits, -, _, . or /"),
    name: text(255).min(1, "Enter the name."),
    short_name: text(50),
    kind: optionalEnum(TestItemKind).refine(
      (value) => value !== "",
      "Select the kind."
    ),
    department_id: z.string().min(1, "Select the department."),
    rate: taka,
    old_rate: taka.optional(),
    vat_percent: percent.optional(),
    discount_group: optionalEnum(DiscountGroup),
    discount_percent: percent.optional(),
    normal_delivery_hours: wholeNumber(1, 8760).optional(),
    urgent_delivery_hours: wholeNumber(1, 8760).optional(),
    gender: optionalEnum(Gender),
    urgent_min_lines: wholeNumber(1, 99).optional(),
    urgent_max_lines: wholeNumber(1, 99).optional(),
    container_item_id: z.string(),
    collect_individually: z.boolean(),
    needle: z.enum(NeedleRequirement),
    collection_count: wholeNumber(1, 10),
    consumable_role: optionalEnum(ConsumableRole),
    is_active: z.boolean(),
  })
  .superRefine((values, context) => {
    if (values.kind === TestItemKind.UrgentDelivery) {
      if (values.urgent_min_lines === undefined) {
        context.addIssue({
          code: "custom",
          path: ["urgent_min_lines"],
          message: "Enter the minimum number of urgent lines.",
        })
      } else if (
        values.urgent_max_lines !== undefined &&
        values.urgent_max_lines < values.urgent_min_lines
      ) {
        context.addIssue({
          code: "custom",
          path: ["urgent_max_lines"],
          message: "The maximum cannot be less than the minimum.",
        })
      }
    }
    if (
      values.kind === TestItemKind.Consumable &&
      values.consumable_role === ""
    ) {
      context.addIssue({
        code: "custom",
        path: ["consumable_role"],
        message: "Select the role.",
      })
    }
  })

/** The form state (`kind` "" until chosen, empty numbers `undefined`); `TestItemOutput` is what a valid form submits. */
export type TestItemValues = z.input<typeof testItemSchema>

export type TestItemOutput = z.output<typeof testItemSchema>

export const emptyTestItem: TestItemValues = {
  code: "",
  name: "",
  short_name: "",
  kind: TestItemKind.Exam,
  department_id: "",
  rate: undefined as unknown as number,
  old_rate: undefined,
  vat_percent: undefined,
  discount_group: "",
  discount_percent: undefined,
  normal_delivery_hours: undefined,
  urgent_delivery_hours: undefined,
  gender: "",
  urgent_min_lines: undefined,
  urgent_max_lines: undefined,
  container_item_id: "",
  collect_individually: false,
  needle: NeedleRequirement.None,
  collection_count: 1,
  consumable_role: "",
  is_active: true,
}

const fromPaisa = (paisa: number | null) =>
  paisa === null ? undefined : paisa / 100
const fromBp = (bp: number | null) => (bp === null ? undefined : bp / 100)
const orUndefined = (value: number | null) => value ?? undefined

/** The edit form's values for a saved test item. */
export function testItemValues(item: TestItemRecord): TestItemOutput {
  return {
    code: item.code,
    name: item.name,
    short_name: item.short_name ?? "",
    kind: item.kind,
    department_id: String(item.department.id),
    rate: item.rate / 100,
    old_rate: fromPaisa(item.old_rate),
    vat_percent: fromBp(item.vat_rate_bp),
    discount_group: item.discount_group ?? "",
    discount_percent: fromBp(item.discount_rate_bp),
    normal_delivery_hours: orUndefined(item.normal_delivery_hours),
    urgent_delivery_hours: orUndefined(item.urgent_delivery_hours),
    gender: item.gender ?? "",
    urgent_min_lines: orUndefined(item.urgent_min_lines),
    urgent_max_lines: orUndefined(item.urgent_max_lines),
    container_item_id: item.container ? String(item.container.id) : "",
    collect_individually: item.collect_individually,
    needle: item.needle,
    collection_count: item.collection_count,
    consumable_role: item.consumable_role ?? "",
    is_active: item.is_active,
  }
}

/** Backend field → form field, for errors on the fields typed in another unit. */
const formFieldOf: Partial<Record<string, keyof TestItemValues>> = {
  vat_rate_bp: "vat_percent",
  discount_rate_bp: "discount_percent",
}

export function testItemFormField(serverField: string): keyof TestItemValues {
  return formFieldOf[serverField] ?? (serverField as keyof TestItemValues)
}
