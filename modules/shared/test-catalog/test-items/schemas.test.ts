import { describe, expect, it } from "vitest"

import { toTestItemPayload } from "@/modules/shared/test-catalog/test-items/api"
import {
  emptyTestItem,
  testItemSchema,
  type TestItemOutput,
} from "@/modules/shared/test-catalog/test-items/schemas"

const exam = {
  ...emptyTestItem,
  code: "HAEM-001",
  name: "Complete Blood Count",
  department_id: "4",
  rate: 450.5,
}

function issuePaths(result: {
  success: boolean
  error?: { issues: { path: PropertyKey[] }[] }
}) {
  return (result.error?.issues ?? []).map((issue) => issue.path.join("."))
}

describe("test item form", () => {
  it("requires the urgent line minimum on urgent delivery items, and a role on consumables", () => {
    expect(
      issuePaths(testItemSchema.safeParse({ ...exam, kind: "urgent_delivery" }))
    ).toEqual(["urgent_min_lines"])
    expect(
      issuePaths(
        testItemSchema.safeParse({
          ...exam,
          kind: "urgent_delivery",
          urgent_min_lines: 3,
          urgent_max_lines: 2,
        })
      )
    ).toEqual(["urgent_max_lines"])
    expect(
      issuePaths(testItemSchema.safeParse({ ...exam, kind: "consumable" }))
    ).toEqual(["consumable_role"])
  })

  it("sends paisa and basis points, and empties the fields the kind does not use", () => {
    const values: TestItemOutput = testItemSchema.parse({
      ...exam,
      kind: "service",
      old_rate: 400,
      vat_percent: 7.5,
      discount_percent: 0,
      normal_delivery_hours: 6,
      gender: "female",
      container_item_id: "9",
      needle: "shared",
      collection_count: 2,
      collect_individually: true,
    })

    expect(toTestItemPayload(values)).toMatchObject({
      kind: "service",
      department_id: 4,
      rate: 45050,
      old_rate: 40000,
      vat_rate_bp: 750,
      discount_rate_bp: 0,
      short_name: null,
      normal_delivery_hours: null,
      gender: null,
      container_item_id: null,
      needle: "none",
      collection_count: 1,
      collect_individually: false,
    })
    expect(toTestItemPayload({ ...values, kind: "exam" })).toMatchObject({
      normal_delivery_hours: 6,
      gender: "female",
      container_item_id: 9,
      needle: "shared",
      collection_count: 2,
      collect_individually: true,
      discount_rate_bp: 0,
    })
  })
})
