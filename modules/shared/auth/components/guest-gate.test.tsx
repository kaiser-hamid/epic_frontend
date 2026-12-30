import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { makeQueryClient } from "@/lib/query-client"
import { GuestGate } from "@/modules/shared/auth/components/guest-gate"

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn() },
  search: "",
}))

vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => new URLSearchParams(navigation.search),
}))

const server = setupServer()

beforeAll(() => server.listen())
beforeEach(() => {
  server.resetHandlers()
  navigation.router.replace.mockClear()
  navigation.search = ""
})
afterAll(() => server.close())

function renderGate(status: number, body: Record<string, unknown>) {
  server.use(
    http.get("/api/auth/me", () => HttpResponse.json(body, { status }))
  )
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <GuestGate>login page</GuestGate>
    </QueryClientProvider>
  )
}

describe("GuestGate", () => {
  it.each([
    { search: "", mustChange: false, target: "/" },
    {
      search: "next=/blood-bank/cases",
      mustChange: false,
      target: "/blood-bank/cases",
    },
    { search: "next=//evil.example", mustChange: false, target: "/" },
    { search: "", mustChange: true, target: "/change-password?next=%2F" },
  ])(
    "sends a logged-in user to $target (?$search)",
    async ({ search, mustChange, target }) => {
      navigation.search = search
      renderGate(200, { data: { must_change_password: mustChange } })

      await waitFor(() =>
        expect(navigation.router.replace).toHaveBeenCalledWith(target)
      )
      expect(screen.queryByText("login page")).not.toBeInTheDocument()
    }
  )

  it.each([
    { reason: "logged out", status: 401, code: "UNAUTHENTICATED" },
    { reason: "the session can't be checked", status: 500, code: "UNKNOWN" },
  ])("shows the login page when $reason", async ({ status, code }) => {
    renderGate(status, { code, message: "" })

    expect(await screen.findByText("login page")).toBeInTheDocument()
    expect(navigation.router.replace).not.toHaveBeenCalled()
  })
})
