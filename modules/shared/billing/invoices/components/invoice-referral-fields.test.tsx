import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { FormProvider, useForm } from "react-hook-form"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest"

import { Form } from "@/components/form"
import { makeQueryClient } from "@/lib/query-client"
import { toCreateInvoicePayload } from "@/modules/shared/billing/invoices/api"
import { InvoiceReferralFields } from "@/modules/shared/billing/invoices/components/invoice-referral-fields"
import {
  emptyNewPatient,
  type InvoiceValues,
} from "@/modules/shared/billing/invoices/schemas"

const secondDoctor = {
  id: 7,
  code: "DR002",
  name: "Dr. Karim",
  degree: "MBBS",
  address: null,
  phone: null,
}

const server = setupServer(
  http.get("/api/doctors/lookup", () =>
    HttpResponse.json({ data: [secondDoctor] })
  )
)

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" })
  // jsdom lacks what cmdk and Radix use for layout and pointer handling.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const values: InvoiceValues = {
  invoice_no: "",
  patient: { ...emptyNewPatient, name: "Rahim Uddin", age_years: 40 },
  items: [{ test_item_id: 12 }],
  referral: { is_self_referral: false, doctor_id: 3 },
  patient_type: "general",
  hn_card_no: "",
  remarks: "",
  delivery_at: "2026-11-09T19:00",
  payment_method: "cash",
  payment_provider: "",
  transaction_id: "",
  paid_amount: 400,
  test_type_details: {},
  documents: [],
}

/** What the bill would send for the submitted values (the referral part, as JSON). */
let sentReferral: Record<string, unknown> | null = null

function Harness({
  onSend,
}: {
  onSend: (referral: Record<string, unknown>) => void
}) {
  const form = useForm<InvoiceValues>({ defaultValues: values })
  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit((submitted) => {
          const body = JSON.parse(
            JSON.stringify(toCreateInvoicePayload(submitted, "key-1", []))
          )
          onSend(body.referral)
        })}
      >
        <InvoiceReferralFields />
        <button type="submit">Save</button>
      </Form>
    </FormProvider>
  )
}

function renderReferral() {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <Harness
        onSend={(referral) => {
          sentReferral = referral
        }}
      />
    </QueryClientProvider>
  )
  return user
}

const secondRefButton = () =>
  screen.getByRole("button", { name: "Second Ref." })
const secondBlock = () =>
  screen.queryByRole("group", { name: "Second referred doctor" })

/** Opens the second doctor and picks Dr. Karim by his code. */
async function pickSecondDoctor(user: ReturnType<typeof userEvent.setup>) {
  await user.click(secondRefButton())
  const block = secondBlock()
  expect(block).not.toBeNull()
  const code = within(block as HTMLElement).getByLabelText("Doctor code")
  await user.type(code, "DR002{Enter}")
  await screen.findByRole("option", { name: /Dr\. Karim/ })
  await user.keyboard("{Enter}")
  await waitFor(() => expect(code).toHaveValue("DR002"))
}

beforeEach(() => {
  sentReferral = null
})

describe("Second Ref.", () => {
  it("sends the second doctor picked in the shown block", async () => {
    const user = renderReferral()

    await pickSecondDoctor(user)
    await user.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(sentReferral).not.toBeNull())
    expect(sentReferral).toEqual({
      is_self_referral: false,
      doctor_id: 3,
      second_doctor_id: 7,
    })
  })

  it("never sends a second doctor picked and then hidden", async () => {
    const user = renderReferral()

    await pickSecondDoctor(user)
    expect(secondRefButton()).toHaveAttribute("aria-expanded", "true")

    await user.click(secondRefButton())
    expect(secondBlock()).toBeNull()
    expect(secondRefButton()).toHaveAttribute("aria-expanded", "false")

    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(sentReferral).not.toBeNull())
    expect(sentReferral).toEqual({ is_self_referral: false, doctor_id: 3 })
    expect(sentReferral).not.toHaveProperty("second_doctor_id")
  })

  it("shows the second doctor empty again after hiding it", async () => {
    const user = renderReferral()

    await pickSecondDoctor(user)
    await user.click(secondRefButton())
    await user.click(secondRefButton())

    const block = secondBlock()
    expect(block).not.toBeNull()
    expect(
      within(block as HTMLElement).getByLabelText("Doctor code")
    ).toHaveValue("")
    expect(
      within(block as HTMLElement).getByLabelText("Doctor name")
    ).toHaveValue("")

    // Shown again but left empty: still nothing is sent for it.
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(sentReferral).not.toBeNull())
    expect(sentReferral).not.toHaveProperty("second_doctor_id")
  })
})

describe("Self", () => {
  const selfButton = () => screen.getByRole("button", { name: "Self" })

  it("closes an open second doctor, disables Second Ref. and sends neither doctor", async () => {
    const user = renderReferral()

    await pickSecondDoctor(user)
    await user.click(selfButton())

    expect(selfButton()).toHaveAttribute("aria-pressed", "true")
    expect(secondBlock()).toBeNull()
    expect(secondRefButton()).toBeDisabled()

    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(sentReferral).not.toBeNull())
    expect(sentReferral).toEqual({ is_self_referral: true })
  })

  it("lets Second Ref. open again, empty, once Self is off", async () => {
    const user = renderReferral()

    await pickSecondDoctor(user)
    await user.click(selfButton())
    await user.click(selfButton())

    expect(selfButton()).toHaveAttribute("aria-pressed", "false")
    expect(secondRefButton()).toBeEnabled()
    expect(secondBlock()).toBeNull()

    await user.click(secondRefButton())
    const block = secondBlock()
    expect(block).not.toBeNull()
    expect(
      within(block as HTMLElement).getByLabelText("Doctor code")
    ).toHaveValue("")
  })
})
