import { describe, expect, it } from "vitest"

import { toCreateCorporateCheckupInvoicePayload } from "@/modules/shared/billing/corporate-checkup-invoices/api"
import { emptyCorporateCheckupInvoiceValues } from "@/modules/shared/billing/corporate-checkup-invoices/schemas"

describe("corporate checkup bill payload", () => {
  it("sends the employee and referral only: no staff reference, no payment", () => {
    const payload = toCreateCorporateCheckupInvoicePayload(
      {
        ...emptyCorporateCheckupInvoiceValues,
        corporate_id: 3,
        corporate_employee_id: 42,
        referral: { is_self_referral: true, referred_by_staff_id: 9 },
        delivery_at: "2026-12-18T10:00",
      },
      "key"
    )

    expect(payload.corporate_employee_id).toBe(42)
    expect(payload.referral.referred_by_staff_id).toBeUndefined()
    expect(payload).not.toHaveProperty("paid_amount")
    expect(payload).not.toHaveProperty("payment_method")
    expect(payload).not.toHaveProperty("corporate_id")
  })
})
