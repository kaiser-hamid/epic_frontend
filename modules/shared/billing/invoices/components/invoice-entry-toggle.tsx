import { Fragment } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"

const entries = [
  { href: "/billing/invoices/new", label: "Invoice Entry" },
  {
    href: "/billing/health-package-invoices/new",
    label: "Health Package Entry",
  },
  {
    href: "/billing/corporate-checkup-invoices/new",
    label: "Corp. Pre-health Entry",
  },
] as const

/**
 * Switches between the bill entry forms, in the page header: one rounded control cut into
 * slices, each as wide as its label with the same padding, split by a plain vertical line (square
 * inner edges). `current` is the page's own.
 */
export function InvoiceEntryToggle({
  current,
}: {
  current: (typeof entries)[number]["href"]
}) {
  return (
    <nav
      aria-label="Bill entry"
      className="flex overflow-hidden rounded-control border"
    >
      {entries.map((entry, index) => {
        const isCurrent = entry.href === current
        return (
          <Fragment key={entry.href}>
            {index > 0 ? (
              <span aria-hidden className="w-px shrink-0 bg-border" />
            ) : null}
            <Button
              asChild
              size="sm"
              variant={isCurrent ? "default" : "ghost"}
              className="rounded-none border-0 focus-visible:ring-inset active:not-aria-[haspopup]:translate-y-0"
            >
              <Link
                href={entry.href}
                aria-current={isCurrent ? "page" : undefined}
              >
                {entry.label}
              </Link>
            </Button>
          </Fragment>
        )
      })}
    </nav>
  )
}
