import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"

import { printBarcodeLabels } from "@/lib/print-service"
import { makeQueryClient } from "@/lib/query-client"
import { CollectionTab } from "@/modules/lab/samples/components/collection-tab"
import { LabLabelPrinter } from "@/modules/lab/samples/components/lab-label-printer"
import { labSampleKeys } from "@/modules/lab/samples/queries"
import type {
  CollectionSample,
  LabSampleCollection,
} from "@/modules/lab/samples/types"

vi.mock("@/modules/shared/rbac/use-can", () => ({ useCan: () => true }))
vi.mock("@/lib/print-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/print-service")>()),
  printBarcodeLabels: vi.fn(async () => {}),
}))

function sample(
  id: number,
  status: CollectionSample["status"],
  command: string | null = null
): CollectionSample {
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
    collected_at: null,
    collected_by: null,
    tests: [],
    is_urgent: false,
    label_print_count: 0,
    label_command: command,
  }
}

function bill(samples: CollectionSample[]): LabSampleCollection {
  return {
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
    samples,
  }
}

const before = bill([
  sample(1, "not_collected"),
  sample(2, "not_collected"),
  sample(3, "collected"),
  sample(4, "collected"),
])
let sent: number[][] = []

const server = setupServer(
  http.get("/api/lab/sample-collection", () =>
    HttpResponse.json({ data: before })
  ),
  http.post("/api/lab/orders/1/samples/collect", async ({ request }) => {
    const { sample_ids: ids } = (await request.json()) as {
      sample_ids: number[]
    }
    sent.push(ids)
    const samples = before.samples.map((tube) =>
      ids.includes(tube.id)
        ? sample(tube.id, "collected", `label ${tube.id};`)
        : tube
    )
    return HttpResponse.json({ data: bill(samples) }, { status: 201 })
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
beforeEach(() => {
  sent = []
  vi.mocked(printBarcodeLabels).mockClear()
})
afterAll(() => server.close())

function renderBill() {
  const queryClient = makeQueryClient()
  queryClient.setQueryData(labSampleKeys.collection("NE1"), before)
  render(
    <QueryClientProvider client={queryClient}>
      <LabLabelPrinter>
        <CollectionTab invoiceNo="NE1" onInvoiceChange={() => {}} />
      </LabLabelPrinter>
    </QueryClientProvider>
  )
  return userEvent.setup()
}

it("lists and collects only the uncollected tubes, prints their labels and takes them off the list", async () => {
  const user = renderBill()

  expect(screen.getByText("Lab Items (2)")).toBeInTheDocument()
  expect(screen.queryByText("LAB3")).not.toBeInTheDocument()
  expect(
    screen.queryByRole("button", { name: /label/i })
  ).not.toBeInTheDocument()
  expect(screen.getByRole("button", { name: "Collect" })).toBeDisabled()

  await user.click(screen.getByRole("checkbox", { name: "Select all tubes" }))
  await user.click(screen.getByRole("button", { name: "Collect (2)" }))

  await waitFor(() => expect(sent).toEqual([[1, 2]]))
  expect(await screen.findByText("Lab Items (0)")).toBeInTheDocument()
  expect(printBarcodeLabels).toHaveBeenCalledExactlyOnceWith(
    "label 1;label 2;",
    expect.anything()
  )
  expect(screen.getByRole("button", { name: "Collect" })).toBeDisabled()
})

it("collects one tube from its row and keeps the other ticked", async () => {
  const user = renderBill()

  await user.click(screen.getByRole("checkbox", { name: "Select all tubes" }))
  await user.click(screen.getByRole("button", { name: "Collect Lab No LAB1" }))

  expect(await screen.findByText("Lab Items (1)")).toBeInTheDocument()
  expect(sent).toEqual([[1]])
  expect(printBarcodeLabels).toHaveBeenCalledExactlyOnceWith(
    "label 1;",
    expect.anything()
  )
  expect(screen.getByRole("button", { name: "Collect (1)" })).toBeEnabled()
})
