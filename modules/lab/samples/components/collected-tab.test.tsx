import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { afterAll, beforeAll, expect, it, vi } from "vitest"

import { printBarcodeLabels } from "@/lib/print-service"
import { makeQueryClient } from "@/lib/query-client"
import { CollectedTab } from "@/modules/lab/samples/components/collected-tab"
import { LabLabelPrinter } from "@/modules/lab/samples/components/lab-label-printer"

vi.mock("@/modules/shared/rbac/use-can", () => ({ useCan: () => true }))
vi.mock("@/lib/print-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/print-service")>()),
  printBarcodeLabels: vi.fn(async () => {}),
}))

function sample(id: number, status: string, command: string | null = null) {
  return {
    id,
    order_id: 1,
    lab_no: `LAB${id}`,
    status,
    department: { id: 1, name: "Biochemistry" },
    sample_type: null,
    tube: null,
    sequence: 1,
    own_tube: false,
    created_at: "2026-12-30T10:00:00+06:00",
    collected_at: status === "collected" ? "2026-12-30T11:00:00+06:00" : null,
    collected_by: null,
    tests: [],
    is_urgent: false,
    label_print_count: status === "collected" ? 1 : 0,
    label_command: command,
  }
}

const bill = (command: string | null = null) => ({
  order: { id: 1, status: "open" },
  invoice: {
    id: 1,
    invoice_no: "NE1",
    status: "active",
    billed_at: "2026-12-30T10:00:00+06:00",
    delivery_at: null,
    referred_by: null,
    remarks: null,
  },
  patient: null,
  samples: [
    sample(1, "collected", command),
    sample(2, "collected"),
    sample(3, "not_collected"),
  ],
})

let printed: unknown = null

const server = setupServer(
  http.get("/api/lab/collected-invoices", () =>
    HttpResponse.json({
      data: [
        {
          order_id: 1,
          invoice_no: "NE1",
          patient: null,
          collected_at: "2026-12-30T11:00:00+06:00",
        },
      ],
      meta: { page_index: 0, page_size: 25, page_count: 1, row_count: 1 },
    })
  ),
  http.get("/api/lab/sample-collection", () =>
    HttpResponse.json({ data: bill() })
  ),
  http.post("/api/lab/orders/1/sample-labels", async ({ request }) => {
    printed = await request.json()
    return HttpResponse.json({ data: bill("label 1;") })
  })
)

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" })
  // jsdom lacks what Radix uses for layout.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})
afterAll(() => server.close())

it("opens a row's bill beside the list and prints an extra label of one collected tube, with a reason", async () => {
  const user = userEvent.setup()
  render(
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={makeQueryClient()}>
        <LabLabelPrinter>
          <CollectedTab />
        </LabLabelPrinter>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )

  await user.click(await screen.findByText("NE1"))

  expect(await screen.findByText("Lab Items (2)")).toBeInTheDocument()
  expect(screen.getByLabelText("Invoice no or Lab No")).toHaveValue("NE1")
  expect(screen.queryByText("LAB3")).not.toBeInTheDocument()

  await user.click(screen.getByRole("button", { name: "Print label LAB1" }))
  await user.keyboard("Label torn{Enter}")

  await waitFor(() =>
    expect(printed).toEqual({ sample_ids: [1], reprint_reason: "Label torn" })
  )
  await waitFor(() =>
    expect(printBarcodeLabels).toHaveBeenCalledExactlyOnceWith(
      "label 1;",
      expect.anything()
    )
  )
})
