import { describe, expect, it } from "vitest"

import {
  corporateEmployeeSchema,
  emptyCorporateEmployee,
} from "@/modules/shared/billing/corporate-checkups/schemas"

const valid = {
  ...emptyCorporateEmployee,
  employee_code: "E-1023",
  name: "Rahim Uddin",
  phone: "01711000000",
  gender: "male",
  age_years: 35,
  designation: "Accountant",
  group_id: "4",
}

function issuePaths(result: {
  success: boolean
  error?: { issues: { path: PropertyKey[] }[] }
}) {
  return (result.error?.issues ?? []).map((issue) => issue.path.join("."))
}

describe("corporate employee form", () => {
  it("takes the age or the date of birth, and needs one of them", () => {
    expect(corporateEmployeeSchema.safeParse(valid).success).toBe(true)
    expect(
      corporateEmployeeSchema.safeParse({
        ...valid,
        age_years: undefined,
        date_of_birth: "1990-05-01",
      }).success
    ).toBe(true)
    expect(
      issuePaths(
        corporateEmployeeSchema.safeParse({ ...valid, age_years: undefined })
      )
    ).toEqual(["age_years"])
  })

  it("requires an exam group", () => {
    expect(
      issuePaths(corporateEmployeeSchema.safeParse({ ...valid, group_id: "" }))
    ).toEqual(["group_id"])
  })
})
