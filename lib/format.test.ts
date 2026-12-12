import { describe, expect, it } from "vitest"

import { formatDateTime, formatDeliveryTime, formatTaka } from "@/lib/format"

describe("formatTaka", () => {
  it("formats integer paisa with lakh grouping", () => {
    expect(formatTaka(12345650)).toBe("1,23,456.50")
    expect(formatTaka(-5)).toBe("-0.05")
  })

  it("rejects non-integer money", () => {
    expect(() => formatTaka(10.5)).toThrow()
  })
})

describe("formatDateTime", () => {
  it("displays in Asia/Dhaka regardless of the machine timezone", () => {
    expect(formatDateTime("2026-10-27T20:30:00Z")).toBe("28 Oct 2026, 02:30am")
  })

  it("shows a 12-hour time with a lowercase am/pm", () => {
    expect(formatDateTime("2026-12-12T20:45:00+06:00")).toBe(
      "12 Dec 2026, 08:45pm"
    )
    expect(formatDateTime("2026-12-12T12:05:00+06:00")).toBe(
      "12 Dec 2026, 12:05pm"
    )
  })
})

describe("formatDeliveryTime", () => {
  it("shows the Dhaka date and 12-hour time with a lowercase am/pm", () => {
    expect(formatDeliveryTime("2026-12-31T10:30:00Z")).toBe(
      "31/12/2026 04:30pm"
    )
    expect(formatDeliveryTime("2026-12-31T21:05:00+06:00")).toBe(
      "31/12/2026 09:05pm"
    )
    expect(formatDeliveryTime("2026-12-31T00:15:00+06:00")).toBe(
      "31/12/2026 12:15am"
    )
  })
})
