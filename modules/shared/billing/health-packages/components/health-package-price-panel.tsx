"use client"

import { TriangleAlertIcon } from "lucide-react"
import { useMemo } from "react"
import { useFormContext, useWatch } from "react-hook-form"

import { NumberControl } from "@/components/form-controls"
import { Money } from "@/components/money"
import { Spinner } from "@/components/ui/spinner"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { cn } from "@/lib/utils"
import type { HealthPackageQuoteInput } from "@/modules/shared/billing/health-packages/api"
import { usePackageQuote } from "@/modules/shared/billing/health-packages/package-endpoints"
import {
  packageItems,
  type PackageItemsValues,
} from "@/modules/shared/billing/health-packages/schemas"
import type { HealthPackageTotals as Totals } from "@/modules/shared/billing/health-packages/types"

/** The typed price in paisa, or null while it is blank or not a whole number of taka. */
function pricePaisa(price: number | undefined): number | null {
  return price === undefined || !Number.isInteger(price) || price < 0
    ? null
    : price * 100
}

/** The form's items and price as the quote takes them, a moment after they last changed. */
function useQuoteInput(): HealthPackageQuoteInput | null {
  const { control } = useFormContext<PackageItemsValues>()
  const exams = useWatch({ control, name: "exams" })
  const vacuette = useWatch({ control, name: "vacuette" })
  const price = useWatch({ control, name: "package_price" })
  const key =
    exams.length === 0
      ? ""
      : JSON.stringify({
          items: packageItems({ exams, vacuette }),
          package_price: pricePaisa(price),
        })
  const debounced = useDebouncedValue(key, 300)

  return useMemo(
    () =>
      debounced === ""
        ? null
        : (JSON.parse(debounced) as HealthPackageQuoteInput),
    [debounced]
  )
}

function Row({
  label,
  paisa,
  strong = false,
  minus = false,
}: {
  label: string
  paisa: number | null | undefined
  strong?: boolean
  minus?: boolean
}) {
  return (
    <>
      <dt
        className={
          strong ? "mt-1 border-t pt-2 font-medium" : "text-muted-foreground"
        }
      >
        {label}
      </dt>
      <dd
        className={cn(
          "text-right tabular-nums",
          strong && "mt-1 border-t pt-2 font-semibold"
        )}
      >
        {paisa === null || paisa === undefined ? (
          "—"
        ) : (
          <>
            {minus && paisa > 0 ? "− " : null}
            <Money paisa={paisa} />
          </>
        )}
      </dd>
    </>
  )
}

/** "10.7% less than buying each one separately", from the server's totals. */
function savingText(totals: Totals | undefined): string | null {
  if (!totals?.discount_amount || totals.total_amount === 0) {
    return null
  }
  const percent = (totals.discount_amount / totals.total_amount) * 100
  return `${percent.toFixed(1)}% less than buying each one separately`
}

/**
 * The form's side panel: the price the patient pays (whole taka), then what the package's items
 * cost at today's rates and the discount that price gives, worked out by the server for the form
 * as it is (never computed here): exams + needles and tubes = total; total − price = discount.
 * Only the price is fixed: when a catalog rate changes later, the total and discount move with
 * it. `children` (the form's buttons) close the panel.
 */
export function HealthPackagePricePanel({
  priceLabel = "Patient pays",
  children,
}: {
  /** The price field's label (a checkup group is paid by the company). */
  priceLabel?: string
  children: React.ReactNode
}) {
  const { control } = useFormContext<PackageItemsValues>()
  const examCount = useWatch({ control, name: "exams" }).length
  const input = useQuoteInput()
  const quote = usePackageQuote(input)
  const totals: Totals | undefined =
    input === null ? undefined : quote.data?.totals
  const saving = savingText(totals)

  return (
    <aside className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-4 lg:sticky lg:top-4">
      <div className="flex flex-col gap-1.5">
        <NumberControl
          name="package_price"
          label={priceLabel}
          unit="Tk"
          required
          max={1_000_000}
          inputClassName="h-10 bg-white dark:bg-input/30"
        />
        {saving ? (
          <p className="text-sm text-muted-foreground">{saving}</p>
        ) : null}
      </div>

      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
        <Row
          label={`${examCount} ${examCount === 1 ? "exam" : "exams"}`}
          paisa={totals?.exam_amount ?? 0}
        />
        <Row label="Needles & tubes" paisa={totals?.consumable_amount ?? 0} />
        <Row
          label="Total at today's rates"
          paisa={totals?.total_amount ?? 0}
          strong
        />
        <Row label="Discount" paisa={totals?.discount_amount} minus />
      </dl>

      {quote.isFetching ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Spinner className="size-3" />
          Updating the totals…
        </p>
      ) : null}
      {totals?.is_priced_above_total ? (
        <p className="flex items-start gap-2 text-sm text-destructive">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
          The price is more than the items cost today. Lower it to save the
          package active.
        </p>
      ) : null}
      {quote.isError ? (
        <p className="text-xs text-destructive">
          Totals could not be calculated. They are checked again on save.
        </p>
      ) : null}

      {children}
    </aside>
  )
}
