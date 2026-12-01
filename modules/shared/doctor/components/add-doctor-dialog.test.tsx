import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { Form } from "@/components/form"
import { makeQueryClient } from "@/lib/query-client"
import { AddDoctorButton } from "@/modules/shared/doctor/components/add-doctor-dialog"

let created: unknown = null

const server = setupServer(
  http.get("/api/doctor-departments", () =>
    HttpResponse.json({
      data: [{ id: 3, code: "MED", title: "Medicine", numbering_code: "MD" }],
    })
  ),
  http.post("/api/doctors", async ({ request }) => {
    created = await request.json()
    return HttpResponse.json(
      {
        data: {
          id: 41,
          code: "DMD00001",
          name: "Dr. Rahim",
          degree: "MBBS",
          address: null,
          phone: null,
        },
      },
      { status: 201 }
    )
  })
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
beforeEach(() => {
  created = null
})
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe("Add doctor dialog", () => {
  it("saves the doctor before closing, without submitting the bill around it", async () => {
    const submitBill = vi.fn((event: React.FormEvent) => event.preventDefault())
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={makeQueryClient()}>
        <Form onSubmit={submitBill}>
          <AddDoctorButton />
        </Form>
      </QueryClientProvider>
    )

    await user.click(screen.getByRole("button", { name: "Add Doctor" }))
    const dialog = await screen.findByRole("dialog")

    await user.click(
      within(dialog).getByRole("combobox", { name: /Department/ })
    )
    await user.click(await screen.findByRole("option", { name: /Medicine/ }))
    await user.type(within(dialog).getByLabelText(/Doctor name/), "Dr. Rahim")
    await user.type(within(dialog).getByLabelText(/Degree/), "MBBS")
    await user.click(within(dialog).getByRole("button", { name: "Save" }))

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    )
    expect(created).toEqual({
      department_id: 3,
      name: "Dr. Rahim",
      degree: "MBBS",
      address: null,
      phone: null,
    })
    expect(submitBill).not.toHaveBeenCalled()
  })
})
