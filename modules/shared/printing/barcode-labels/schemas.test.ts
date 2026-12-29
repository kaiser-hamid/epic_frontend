import { describe, expect, it } from "vitest"

import { barcodeLabelSchema } from "@/modules/shared/printing/barcode-labels/schemas"

const design = {
  code: "rack_label",
  name: "Rack Label",
  type: "label",
  ezpx: "^W38\r\n^L\r\nAB,5,83,1,1,0,0,^V00\r\nE\r\n",
}

const invalidFields = (values: object) => {
  const result = barcodeLabelSchema.safeParse({ ...design, ...values })
  return result.success ? [] : result.error.issues.map((issue) => issue.path[0])
}

describe("barcodeLabelSchema", () => {
  it("accepts a complete design, whatever its line endings", () => {
    expect(invalidFields({})).toEqual([])
    expect(invalidFields({ ezpx: "^W38\n^L\nE" })).toEqual([])
  })

  it.each([
    ["no label start", "^W38\nE"],
    ["no label end", "^W38\n^L\nAB,5,83,1,1,0,0,^V00"],
    ["text after the end", "^W38\n^L\nE\nAB,5,83"],
    ["a GoLabel project file", "<?xml version='1.0'?><PrintJob />"],
  ])("refuses a design with %s", (_case, ezpx) => {
    expect(invalidFields({ ezpx })).toEqual(["ezpx"])
  })

  it("refuses a code with capitals or spaces, and a missing type", () => {
    expect(invalidFields({ code: "Rack Label" })).toEqual(["code"])
    expect(invalidFields({ type: "" })).toEqual(["type"])
  })
})
