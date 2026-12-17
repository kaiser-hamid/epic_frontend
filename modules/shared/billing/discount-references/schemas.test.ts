import { describe, expect, it } from "vitest"

import { marketingList } from "@/modules/shared/billing/discount-references/lists"
import {
  discountReferenceSchema,
  emptyDiscountReference,
} from "@/modules/shared/billing/discount-references/schemas"

const corporates = discountReferenceSchema(marketingList("corporates"))
const directors = discountReferenceSchema(
  marketingList("director-shareholders")
)
const valid = {
  ...emptyDiscountReference,
  name: "Sample Steels Ltd.",
  scope: "discount",
}

function issuePaths(result: {
  success: boolean
  error?: { issues: { path: PropertyKey[] }[] }
}) {
  return (result.error?.issues ?? []).map((issue) => issue.path.join("."))
}

describe("marketing list entries", () => {
  it("requires a kind on the lists with kinds only", () => {
    expect(issuePaths(directors.safeParse(valid))).toEqual(["kind"])
    expect(issuePaths(directors.safeParse({ ...valid, kind: "ward" }))).toEqual(
      ["kind"]
    )
    expect(directors.safeParse({ ...valid, kind: "shareholder" }).success).toBe(
      true
    )
    expect(corporates.safeParse(valid).success).toBe(true)
  })

  it("requires what a corporate is engaged for on the corporates list only", () => {
    expect(issuePaths(corporates.safeParse({ ...valid, scope: "" }))).toEqual([
      "scope",
    ])
    expect(
      corporates.safeParse({ ...valid, scope: "pre_health_checkup" }).success
    ).toBe(true)
    expect(
      directors.safeParse({ ...valid, kind: "director", scope: "" }).success
    ).toBe(true)
  })

  it.each(["031-711000", "+8801711000000", "01711000000"])(
    "accepts a mobile or landline phone: %s",
    (phone) => {
      expect(corporates.safeParse({ ...valid, phone }).success).toBe(true)
    }
  )

  it("rejects a malformed phone", () => {
    expect(
      issuePaths(corporates.safeParse({ ...valid, phone: "call us" }))
    ).toEqual(["phone"])
  })
})
