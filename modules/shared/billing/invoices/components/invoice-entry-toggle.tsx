import Link from "next/link"

import { Button } from "@/components/ui/button"

const entries = [
  { href: "/billing/invoices/new", label: "New Invoice Entry" },
  {
    href: "/billing/health-package-invoices/new",
    label: "New Health Package Entry",
  },
] as const

/**
 * Switches between the two bill entry forms, in the page header. Both buttons keep one width, so
 * the toggle doesn't move as it switches; `current` is the page's own.
 */
export function InvoiceEntryToggle({
  current,
}: {
  current: (typeof entries)[number]["href"]
}) {
  return (
    <nav aria-label="Bill entry" className="flex rounded-lg border p-0.5">
      {entries.map((entry) => {
        const isCurrent = entry.href === current
        return (
          <Button
            key={entry.href}
            asChild
            size="sm"
            variant={isCurrent ? "default" : "ghost"}
            className="w-48"
          >
            <Link
              href={entry.href}
              aria-current={isCurrent ? "page" : undefined}
            >
              {entry.label}
            </Link>
          </Button>
        )
      })}
    </nav>
  )
}
