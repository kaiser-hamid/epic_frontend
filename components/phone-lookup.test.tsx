import { zodResolver } from "@hookform/resolvers/zod"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FormProvider, useForm } from "react-hook-form"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { z } from "zod"

import { Form } from "@/components/form"
import { PhoneLookupControl } from "@/components/phone-lookup"
import { phone } from "@/lib/form-schemas"

const schema = z.object({ phone })

function Lookup({ onSearch }: { onSearch: (phone: string) => void }) {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { phone: "" },
  })
  return (
    <FormProvider {...form}>
      <Form>
        <PhoneLookupControl
          name="phone"
          onSearch={onSearch}
          matches={undefined}
          loading={false}
          error={false}
          noun="patient"
          describe={() => ({ title: "", detail: "" })}
          onPick={() => {}}
        />
      </Form>
    </FormProvider>
  )
}

beforeAll(() => {
  // jsdom lacks what cmdk uses for layout.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.scrollIntoView ??= () => {}
})

describe("phone lookup", () => {
  it("looks up only a whole Bangladeshi mobile number", async () => {
    const onSearch = vi.fn()
    const user = userEvent.setup()
    render(<Lookup onSearch={onSearch} />)
    const input = screen.getByRole("combobox", { name: "Contact no" })

    await user.type(input, "01212345678{Enter}")
    expect(
      await screen.findByText(
        "Enter an 11-digit mobile number starting with 013 to 019."
      )
    ).toBeInTheDocument()
    expect(onSearch).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, "01712345678{Enter}")
    expect(onSearch).toHaveBeenCalledWith("01712345678")
  })
})
