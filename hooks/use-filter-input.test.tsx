import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { expect, it } from "vitest"

import { useFilterInput } from "@/hooks/use-filter-input"

function SearchBox({ commits }: { commits: (string | null)[] }) {
  const [applied, setApplied] = useState<string | null>(null)
  const props = useFilterInput(applied, (next) => {
    commits.push(next)
    setApplied(next)
  })
  return (
    <>
      <input aria-label="Search" {...props} />
      <button type="button">Elsewhere</button>
    </>
  )
}

it("applies the search on Enter or blur, never while typing", async () => {
  const user = userEvent.setup()
  const commits: (string | null)[] = []
  render(<SearchBox commits={commits} />)
  const input = screen.getByLabelText("Search")

  await user.type(input, "  rahim ")
  expect(commits).toEqual([])

  await user.keyboard("{Enter}")
  expect(commits).toEqual(["rahim"])

  await user.click(screen.getByText("Elsewhere"))
  expect(commits).toEqual(["rahim"])

  await user.clear(input)
  await user.click(screen.getByText("Elsewhere"))
  expect(commits).toEqual(["rahim", null])
})
