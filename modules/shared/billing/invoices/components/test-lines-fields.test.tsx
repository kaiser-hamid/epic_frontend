import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { FormProvider, useForm } from "react-hook-form"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"

import { Form } from "@/components/form"
import { makeQueryClient } from "@/lib/query-client"
import { TestLinesFields } from "@/modules/shared/billing/invoices/components/test-lines-fields"
import type { TestLineValues } from "@/modules/shared/billing/invoices/schemas"
import type { TestItem } from "@/modules/shared/test-catalog/types"

const cbc: TestItem = {
  id: 12,
  code: "HAEM-001",
  name: "Complete Blood Count (CBC)",
  kind: "service",
  department_id: 4,
  department_name: "Haematology",
  test_type: "lab",
  opens_record: false,
  discount_group: "pathology_regular",
  rate: 40000,
  discount_percent: null,
  discount_not_allowed: false,
}

const server = setupServer(
  http.get("/api/test-items/lookup", () => HttpResponse.json({ data: [cbc] }))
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

const ROWS = 8

function Harness({ items }: { items: Partial<TestLineValues>[] }) {
  const form = useForm<{ items: Partial<TestLineValues>[] }>({
    defaultValues: { items },
  })
  return (
    <FormProvider {...form}>
      <Form onSubmit={(event) => event.preventDefault()}>
        <TestLinesFields quote={undefined} minRows={ROWS} />
      </Form>
    </FormProvider>
  )
}

function renderLines(items: Partial<TestLineValues>[]) {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <Harness items={items} />
    </QueryClientProvider>
  )
  return user
}

const emptyRows = (count: number) => Array.from({ length: count }, () => ({}))
const itemId = (row: number) =>
  screen.getByRole("combobox", { name: `Test ${row} item ID` })
const rowCount = () =>
  screen.getAllByRole("combobox", { name: /^Test \d+ item ID$/ }).length

describe("test lines", () => {
  it("starts with eight rows, only the first open", () => {
    renderLines(emptyRows(ROWS))

    expect(rowCount()).toBe(ROWS)
    expect(itemId(1)).toBeEnabled()
    for (let row = 2; row <= ROWS; row++) {
      expect(itemId(row)).toBeDisabled()
    }
  })

  it("opens the next row once a test is picked, and moves the focus to it", async () => {
    const user = renderLines(emptyRows(ROWS))

    await user.type(itemId(1), "CBC{Enter}")
    await screen.findByRole("option", { name: /Complete Blood Count/ })
    await user.keyboard("{Enter}")

    await waitFor(() => expect(itemId(2)).toHaveFocus())
    expect(itemId(1)).toBeEnabled()
    expect(itemId(3)).toBeDisabled()
  })

  it("never lets Enter on an empty row jump into a locked one", async () => {
    const user = renderLines(emptyRows(ROWS))

    itemId(1).focus()
    await user.keyboard("{Enter}")

    expect(itemId(2)).not.toHaveFocus()
    expect(itemId(2)).toBeDisabled()
  })

  it("Add row adds a row and goes to the first open one", async () => {
    const user = renderLines([
      { test_item_id: cbc.id, item: cbc },
      ...emptyRows(ROWS - 1),
    ])

    await user.click(screen.getByRole("button", { name: "Add row" }))

    expect(rowCount()).toBe(ROWS + 1)
    await waitFor(() => expect(itemId(2)).toHaveFocus())
    expect(itemId(ROWS + 1)).toBeDisabled()
  })

  it("keeps eight rows when a picked test is removed, and opens its row again", async () => {
    const user = renderLines([
      { test_item_id: cbc.id, item: cbc },
      ...emptyRows(ROWS - 1),
    ])

    expect(screen.getByRole("button", { name: "Remove test 2" })).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "Remove test 1" }))

    expect(rowCount()).toBe(ROWS)
    expect(itemId(1)).toHaveValue("")
    expect(itemId(1)).toBeEnabled()
    expect(itemId(2)).toBeDisabled()
  })
})
