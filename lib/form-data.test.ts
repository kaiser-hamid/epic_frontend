import { describe, expect, it } from "vitest"

import { toFormData } from "@/lib/form-data"

describe("toFormData", () => {
  it("writes nested objects and arrays in Laravel's bracket notation", () => {
    const formData = toFormData({
      patient_id: 9,
      items: [
        { test_item_id: 12, quantity: 1 },
        { test_item_id: 30, quantity: 2 },
      ],
      referral: { doctor_id: 3 },
    })

    expect([...formData.entries()]).toEqual([
      ["patient_id", "9"],
      ["items[0][test_item_id]", "12"],
      ["items[0][quantity]", "1"],
      ["items[1][test_item_id]", "30"],
      ["items[1][quantity]", "2"],
      ["referral[doctor_id]", "3"],
    ])
  })

  it("sends booleans as 1/0, null as empty, and leaves out undefined and empty objects", () => {
    const formData = toFormData({
      referral: { is_self_referral: false, remark: null, doctor_id: undefined },
      urgent: true,
      test_type_details: {},
    })

    expect([...formData.entries()]).toEqual([
      ["referral[is_self_referral]", "0"],
      ["referral[remark]", ""],
      ["urgent", "1"],
    ])
  })

  it("sends a file as a file part", () => {
    const file = new File(["jpeg"], "bill-document.jpg", { type: "image/jpeg" })
    const sent = toFormData({ document: file }).get("document")

    expect(sent).toBeInstanceOf(File)
    expect((sent as File).name).toBe("bill-document.jpg")
  })
})
