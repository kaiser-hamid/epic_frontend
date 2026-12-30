import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, expect, it, vi } from "vitest"

import { useLoggedLabelPrint } from "@/components/label-print-flow"

const send = vi.fn()

function LabelButton() {
  const { print, element } = useLoggedLabelPrint({
    send,
    isPending: false,
    labelCount: () => 1,
    errorText: () => "",
    onLogged: () => {},
  })
  return (
    <>
      <button type="button" onClick={() => print({ isReprint: true })}>
        Label
      </button>
      {element}
    </>
  )
}

beforeAll(() => {
  // jsdom lacks what Radix uses for layout.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

it("prints on Enter once a reprint reason is typed", async () => {
  const user = userEvent.setup()
  render(<LabelButton />)
  await user.click(screen.getByRole("button", { name: "Label" }))

  await user.keyboard("{Enter}")
  expect(
    await screen.findByText("Enter a reason (at least 3 characters).")
  ).toBeInTheDocument()
  expect(send).not.toHaveBeenCalled()

  await user.keyboard("Label smudged{Enter}")
  await vi.waitFor(() => expect(send).toHaveBeenCalledOnce())
  expect(send.mock.calls[0]?.slice(0, 2)).toEqual([
    { isReprint: true },
    "Label smudged",
  ])
})
