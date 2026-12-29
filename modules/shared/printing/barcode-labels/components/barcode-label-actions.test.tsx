import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"

import { makeQueryClient } from "@/lib/query-client"
import { BarcodeLabelRowActions } from "@/modules/shared/printing/barcode-labels/components/barcode-label-actions"
import type { BarcodeLabel } from "@/modules/shared/printing/barcode-labels/types"

let sent: unknown = null

const label: BarcodeLabel = {
  id: 2,
  code: "lab_sample_label",
  name: "Lab Sample Barcode",
  type: { value: "barcode", label: "Barcode" },
  ezpx: "^W38\r\n^L\r\nAB,5,83,1,1,0,0,^V00\r\nE\r\n",
  is_in_use: true,
  created_at: null,
  updated_at: null,
}

const server = setupServer(
  http.put("/api/printing/barcode-labels/2", async ({ request }) => {
    sent = await request.json()
    return HttpResponse.json({ data: label })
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
  Element.prototype.scrollIntoView ??= () => {}
})
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

async function openMenu(record: BarcodeLabel, canManage: boolean) {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <BarcodeLabelRowActions record={record} canManage={canManage} />
    </QueryClientProvider>
  )
  await user.click(
    screen.getByRole("button", { name: `Actions for ${record.name}` })
  )
  return user
}

const menuItems = () =>
  screen.getAllByRole("menuitem").map((item) => item.textContent)

describe("BarcodeLabelRowActions", () => {
  it("shows a code that is already taken on the code field", async () => {
    server.use(
      http.put("/api/printing/barcode-labels/2", () =>
        HttpResponse.json(
          {
            message: "This code is already taken.",
            code: "VALIDATION_FAILED",
            errors: { code: ["This code is already taken."] },
          },
          { status: 422 }
        )
      )
    )
    const user = await openMenu({ ...label, is_in_use: false }, true)
    await user.click(screen.getByRole("menuitem", { name: "Edit" }))
    await user.click(screen.getByRole("button", { name: "Save" }))

    expect(await screen.findByText("This code is already taken.")).toBeVisible()
    expect(screen.getByLabelText(/^Code\W*$/)).toBeInvalid()
  })

  it("offers delete only for a design nothing prints", async () => {
    await openMenu({ ...label, is_in_use: false }, true)
    expect(menuItems()).toEqual(["Edit", "Delete"])
  })

  it("only shows the design without the manage permission", async () => {
    await openMenu({ ...label, is_in_use: false }, false)
    expect(menuItems()).toEqual(["View"])
  })

  it("edits a printed design but keeps its code", async () => {
    const user = await openMenu(label, true)
    expect(menuItems()).toEqual(["Edit"])

    await user.click(screen.getByRole("menuitem", { name: "Edit" }))
    expect(screen.getByLabelText("Code")).toHaveAttribute("readonly")
    const name = screen.getByLabelText(/^Name/)
    await user.clear(name)
    await user.type(name, "Tube Barcode")
    await user.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(sent).not.toBeNull())
    expect(sent).toMatchObject({
      code: "lab_sample_label",
      name: "Tube Barcode",
      type: "barcode",
    })
  })
})
