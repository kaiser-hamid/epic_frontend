import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"

import { makeQueryClient } from "@/lib/query-client"
import { DiscountPolicyDialog } from "@/modules/shared/billing/discount-policies/components/discount-policy-dialog"
import type { DiscountPolicy } from "@/modules/shared/billing/discount-policies/types"
import { discountGroupLabels } from "@/modules/shared/test-catalog/enums"

let sent: unknown = null

const policy: DiscountPolicy = {
  id: 8,
  code: "EMPLOYEE_FAMILY",
  name: "EHCL Employee & Family",
  patient_type: { value: "staff", label: "Staff/Family/Relatives" },
  rates: Object.entries(discountGroupLabels).map(([group, label], index) => ({
    discount_group: group as DiscountPolicy["rates"][number]["discount_group"],
    label,
    discount_percent: index === 0 ? 65 : 0,
  })),
  is_custom: false,
  is_active: true,
  is_default: false,
  updated_at: null,
}

const server = setupServer(
  http.put("/api/billing/discount-policies/8", async ({ request }) => {
    sent = await request.json()
    return HttpResponse.json({ data: policy })
  })
)

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" })
  // jsdom lacks what Radix uses for layout and pointer handling.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe("DiscountPolicyDialog", () => {
  it("edits the rates, refusing more than 100%, and sends them with the status", async () => {
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={makeQueryClient()}>
        <DiscountPolicyDialog policy={policy} open onOpenChange={() => {}} />
      </QueryClientProvider>
    )

    const pathology = screen.getByLabelText("Pathology Regular")
    await user.clear(pathology)
    await user.type(pathology, "70")
    await user.type(screen.getByLabelText("Imaging"), "12.5")
    expect(pathology).toHaveValue("70")

    const daycare = screen.getByLabelText("Daycare")
    await user.type(daycare, "150")
    expect(daycare).toHaveValue("15")

    await user.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(sent).not.toBeNull())
    expect(sent).toMatchObject({
      rates: {
        pathology_regular: 70,
        imaging: 12.5,
        daycare: 15,
        outsourcing: null,
      },
      is_active: true,
    })
  })
})
