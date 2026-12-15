"use client"

import { EraserIcon, PlusIcon, TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
import { flushSync } from "react-dom"
import {
  Controller,
  useController,
  useFieldArray,
  useFormContext,
  useWatch,
} from "react-hook-form"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { focusNextField } from "@/components/form"
import { Money } from "@/components/money"
import { ReadonlyInput } from "@/components/readonly-input"
import { RequiredMark } from "@/components/required-mark"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDeliveryTime, formatTaka } from "@/lib/format"
import {
  DeliveryStatus,
  deliveryStatusLabels,
} from "@/modules/shared/billing/enums"
import { isVacuetteLine } from "@/modules/shared/billing/invoices/api"
import { type TestLineValues } from "@/modules/shared/billing/invoices/schemas"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"
import { useTestItemLookup } from "@/modules/shared/test-catalog/queries"
import type { TestItem } from "@/modules/shared/test-catalog/types"

type TestLine = TestLineValues

/** Any form whose test lines sit at `items` (New Bill Entry, Exam Add). */
type LinesFormValues = { items: TestLineValues[] }

/** An item already on the bill, kept out of the Item ID search. */
export type BilledItem = { id: number; code: string; name: string }

/** One test line as the server's quote prices it. */
export type QuotedLine = {
  test_item_id: number
  discount_percent: number | null
  discount_amount: number
  net_amount: number
  delivery_at: string | null
}

/** What the lines table shows from a quote: each line's price and what saving would refuse. */
export type LinesQuote = {
  items: QuotedLine[]
  warnings: { code: string; message: string }[]
}

/**
 * Catalog rate × quantity (1 for a test), for the preview only. The server bills from its own
 * catalog.
 */
function lineAmount(line: Partial<TestLine> | undefined): number | null {
  return line?.item ? line.item.rate * (line.quantity ?? 1) : null
}

/**
 * The discount the server's quote gives one test: its percent (0 without a discount policy) and
 * paisa.
 */
type LineDiscount = { percent: number; amount: number }

function lineDiscount(
  quotedLines: ReadonlyMap<number, QuotedLine>,
  testItemId: number | undefined
): LineDiscount | undefined {
  const quoted =
    testItemId === undefined ? undefined : quotedLines.get(testItemId)
  if (quoted === undefined) {
    return undefined
  }
  const percent = quoted.discount_percent ?? 0
  // No discount (a service, a needle or tube, no policy) shows a dash, like an unquoted line.
  return percent === 0 && quoted.discount_amount === 0
    ? undefined
    : { percent, amount: quoted.discount_amount }
}

/**
 * The test lines table of any form with `items` (see `InvoiceTestItemsFields`), priced by
 * `quote`. `showNetAmount` adds an "Amt after discount" column (Exam Add).
 *
 * Rows fill in order: a row with a picked test, and the first row without one, take input; the
 * empty rows after that stay locked (Item ID read-only), so no row in the middle is skipped.
 * Add row appends an empty row and goes to the first open one. A row is cleared, never removed,
 * so the table keeps its rows. Eight rows show; more scroll under a fixed header.
 */
export function TestLinesFields({
  actions,
  quote,
  showNetAmount = false,
  billedItems = [],
}: {
  actions?: React.ReactNode
  quote: LinesQuote | undefined
  showNetAmount?: boolean
  /** Items already on the bill (Exam Add): never offered again. */
  billedItems?: readonly BilledItem[]
}) {
  const { control, formState, getValues, setFocus } =
    useFormContext<LinesFormValues>()
  const items = useFieldArray({ control, name: "items" })
  const lines = useWatch({ control, name: "items" })
  const itemsError = formState.errors.items
  const quotedLines = new Map(
    (quote?.items ?? []).map((line) => [line.test_item_id, line])
  )
  const quotedLine = (testItemId: number | undefined) =>
    testItemId === undefined ? undefined : quotedLines.get(testItemId)

  // The row to fill next: the first without a picked test. Rows after it are locked.
  const nextIndex = lines.findIndex((line) => line?.item === undefined)

  /** Appends an empty row after the last and focuses it (the last row was just picked). */
  function addTest() {
    items.append(
      {},
      {
        focusName: `items.${items.fields.length}.test_item_id`,
      }
    )
  }

  /** Add row: one more empty row; the focus goes to the first open row. */
  function addRow() {
    const open = nextIndex === -1 ? items.fields.length : nextIndex
    items.append({}, { focusName: `items.${open}.test_item_id` })
  }

  /** After a row is cleared: the focus goes to the first open row (the cleared one or before). */
  function focusOpenRow() {
    const open = getValues("items").findIndex((line) => line.item === undefined)
    if (open !== -1) {
      setFocus(`items.${open}.test_item_id`)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {/* The header (28px, its 1px line) and eight 32px rows (the first 4px more) show; more scroll, the header stays. */}
      <div className="[&>[data-slot=table-container]]:max-h-[calc(var(--spacing)*72+1px)] [&>[data-slot=table-container]]:overflow-y-auto">
        <Table className="dense-controls">
          <TableHeader className="sticky top-0 z-10 bg-background">
            <TableRow>
              <TableHead className="w-10">Sl</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>
                Item ID <RequiredMark />
              </TableHead>
              <TableHead>Item name</TableHead>
              <TableHead className="text-right">Rate</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Delivery status</TableHead>
              <TableHead>Delivery time</TableHead>
              <TableHead className="text-right">Disc(%)</TableHead>
              <TableHead className="text-right">Disc(Amt)</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              {showNetAmount ? (
                <TableHead className="text-right">Amt after discount</TableHead>
              ) : null}
              <TableHead className="w-10">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.fields.map((line, index) => (
              <TestLineRow
                key={line.id}
                index={index}
                // Tests on the other rows are not offered again; this row's own may stay.
                otherLines={lines.filter((_, other) => other !== index)}
                billedItems={billedItems}
                discount={lineDiscount(quotedLines, lines[index]?.test_item_id)}
                deliveryAt={quotedLine(lines[index]?.test_item_id)?.delivery_at}
                netAmount={
                  showNetAmount
                    ? (quotedLine(lines[index]?.test_item_id)?.net_amount ??
                      null)
                    : undefined
                }
                locked={
                  nextIndex !== -1 &&
                  index > nextIndex &&
                  lines[index]?.item === undefined
                }
                isLast={index === items.fields.length - 1}
                onAdd={addTest}
                onCleared={focusOpenRow}
              />
            ))}
          </TableBody>
        </Table>
      </div>
      <FieldError errors={[itemsError?.root ?? itemsError]} />
      {(quote?.warnings ?? []).map((warning) => (
        <p
          key={warning.code}
          role="alert"
          className="flex items-center gap-2 text-sm text-destructive"
        >
          <TriangleAlertIcon className="size-4 shrink-0" />
          {warning.message}
        </p>
      ))}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <PlusIcon data-icon="inline-start" />
          Add row
        </Button>
        {actions}
      </div>
    </div>
  )
}

function testItemOption(item: TestItem) {
  return (
    <div className="flex w-full items-center gap-3">
      <div className="flex min-w-0 flex-col">
        <span className="truncate">
          <span className="font-medium">{item.code}</span> · {item.name}
        </span>
        {item.department_name ? (
          <span className="text-xs text-muted-foreground">
            {item.department_name}
          </span>
        ) : null}
      </div>
      <Money
        paisa={item.rate}
        className="ml-auto text-xs text-muted-foreground tabular-nums"
      />
    </div>
  )
}

/** The term also matches a test already on the form, so the empty list means "all added". */
function matchesPicked(lines: Partial<TestLine>[], search: string): boolean {
  return matchesItem(
    lines.flatMap(({ item }) => (item === undefined ? [] : [item])),
    search
  )
}

function matchesItem(
  items: readonly { code: string; name: string }[],
  search: string
): boolean {
  const term = search.toLowerCase()
  return items.some(
    (item) =>
      item.code.toLowerCase().includes(term) ||
      item.name.toLowerCase().includes(term)
  )
}

function TestLineRow({
  index,
  otherLines,
  billedItems,
  discount,
  deliveryAt,
  netAmount,
  locked,
  isLast,
  onAdd,
  onCleared,
}: {
  index: number
  otherLines: Partial<TestLine>[]
  billedItems: readonly BilledItem[]
  /**
   * From the server's quote; shown only, the Amount stays the catalog rate. Undefined (a dash)
   * until quoted, and when the line has no discount.
   */
  discount: LineDiscount | undefined
  /** The line's delivery time from the server's quote (exam lines with delivery hours). */
  deliveryAt: string | null | undefined
  /** The line's amount after its discount, from the quote; the column is left out when undefined. */
  netAmount?: number | null
  /** After the row to fill next: its Item ID is read-only until the rows before are filled. */
  locked: boolean
  isLast: boolean
  /** Appends a row and focuses its Item ID. */
  onAdd: () => void
  /** After Clear row emptied this row. */
  onCleared: () => void
}) {
  const { control, setValue, clearErrors } = useFormContext<LinesFormValues>()
  const itemPath = `items.${index}.item` as const
  const {
    field: { ref: inputRef, name: fieldName, onChange, onBlur },
    fieldState,
  } = useController({
    control,
    name: `items.${index}.test_item_id`,
  })
  const line = useWatch({ control, name: `items.${index}` })
  const item = line.item
  // Item ID searches code and name: Enter runs it for the typed text.
  const [code, setCode] = useState(item?.code ?? "")
  const [search, setSearch] = useState("")
  const lookup = useTestItemLookup(search, [
    ...otherLines.flatMap(({ test_item_id }) =>
      test_item_id === undefined ? [] : [test_item_id]
    ),
    ...billedItems.map(({ id }) => id),
  ])
  const nameId = `items.${index}.item.name`
  const amount = lineAmount(line)
  const rowLabel = `Test ${index + 1}`
  const isVacuette = isVacuetteLine(line)
  const isExam = item?.kind === TestItemKind.Exam

  const listProps = {
    onSearch: (term: string) =>
      term === search ? void lookup.refetch() : setSearch(term),
    items: lookup.data,
    loading: lookup.isFetching && !lookup.data,
    error: lookup.isError,
    picked: item !== undefined,
    getKey: (option: TestItem) => String(option.id),
    renderItem: testItemOption,
    listClassName: "w-96",
    emptyText: matchesPicked(otherLines, search)
      ? "All matching tests are already added."
      : matchesItem(billedItems, search)
        ? "All matching tests are already on this invoice."
        : "No data found.",
    onSelect: pick,
  }

  function edit(text: string) {
    setCode(text)
    // Editing a picked test unpicks it; a row without a picked test is ignored on save.
    if (item) {
      setValue(itemPath, undefined)
      onChange(undefined)
    }
  }

  /** Clear row: the row stays, empty (its test, typed text and delivery status gone). */
  function clear() {
    flushSync(() => {
      setCode("")
      setSearch("")
      setValue(`items.${index}`, {}, { shouldDirty: true })
      clearErrors(`items.${index}`)
    })
    onCleared()
  }

  function pick(option: TestItem) {
    // Rendered at once, so the next row is open before the focus moves on to it.
    flushSync(() => {
      setCode(option.code)
      setValue(itemPath, option)
      // A newly picked test starts Normal.
      setValue(`items.${index}.delivery_status`, undefined)
      onChange(option.id)
    })
    // The quantity is fixed: on to the next test, adding its row after the last.
    if (isLast) {
      onAdd()
      return
    }
    const nameInput = document.getElementById(nameId)
    if (nameInput) {
      focusNextField(nameInput)
    }
  }

  return (
    <TableRow className="*:align-top hover:bg-transparent">
      <TableCell className="text-muted-foreground tabular-nums">
        {/* As tall as the row's inputs, so the number lines up with them. */}
        <span className="flex h-6 items-center">{index + 1}</span>
      </TableCell>
      <TableCell className="min-w-32">
        <ReadonlyInput
          aria-label={`${rowLabel} department`}
          value={item?.department_name}
        />
      </TableCell>
      <TableCell className="min-w-28">
        {isVacuette ? (
          <ReadonlyInput
            id={fieldName}
            aria-label={`${rowLabel} item ID`}
            value={item?.code}
          />
        ) : (
          <AutocompleteInput
            {...listProps}
            id={fieldName}
            ref={inputRef}
            aria-label={`${rowLabel} item ID`}
            aria-invalid={fieldState.invalid}
            // Locked: white like any input, but takes no typing and is no Tab or Enter stop.
            readOnly={locked}
            tabIndex={locked ? -1 : undefined}
            value={code}
            onValueChange={edit}
            onBlur={onBlur}
          />
        )}
        <FieldError errors={[fieldState.error]} className="mt-1" />
      </TableCell>
      <TableCell className="min-w-56">
        <ReadonlyInput
          id={nameId}
          aria-label={`${rowLabel} item name`}
          value={item?.name}
        />
      </TableCell>
      <TableCell className="min-w-28">
        <ReadonlyInput
          aria-label={`${rowLabel} rate`}
          className="text-right tabular-nums"
          value={item ? formatTaka(item.rate) : null}
        />
      </TableCell>
      <TableCell className="w-20 min-w-20">
        {/* A test is billed once (`billedLines` sends 1), a needle or tube as Add Vacuette gave it. */}
        <ReadonlyInput
          aria-label={`${rowLabel} quantity`}
          className="tabular-nums"
          value={item ? String(line.quantity ?? 1) : null}
        />
      </TableCell>
      <TableCell className="min-w-28">
        {isExam ? (
          <Controller
            control={control}
            name={`items.${index}.delivery_status`}
            render={({ field }) => (
              <Select
                value={field.value ?? DeliveryStatus.Normal}
                onValueChange={(next) => field.onChange(next as DeliveryStatus)}
              >
                <SelectTrigger
                  ref={field.ref}
                  aria-label={`${rowLabel} delivery status`}
                  // Enter goes from Item ID to the next row's; Tab and the mouse still reach it.
                  data-enter-skip=""
                  onBlur={field.onBlur}
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(DeliveryStatus).map((status) => (
                    <SelectItem key={status} value={status}>
                      {deliveryStatusLabels[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        ) : (
          <ReadonlyInput
            aria-label={`${rowLabel} delivery status`}
            value={null}
          />
        )}
      </TableCell>
      <TableCell className="min-w-40">
        <ReadonlyInput
          aria-label={`${rowLabel} delivery time`}
          value={isExam && deliveryAt ? formatDeliveryTime(deliveryAt) : null}
        />
      </TableCell>
      <TableCell className="min-w-20">
        <ReadonlyInput
          aria-label={`${rowLabel} discount percent`}
          className="text-right tabular-nums"
          value={item && discount ? `${discount.percent}%` : null}
        />
      </TableCell>
      <TableCell className="min-w-28">
        <ReadonlyInput
          aria-label={`${rowLabel} discount amount`}
          className="text-right tabular-nums"
          value={item && discount ? formatTaka(discount.amount) : null}
        />
      </TableCell>
      <TableCell className="min-w-28">
        <ReadonlyInput
          aria-label={`${rowLabel} amount`}
          className="text-right tabular-nums"
          value={amount === null ? null : formatTaka(amount)}
        />
      </TableCell>
      {netAmount !== undefined ? (
        <TableCell className="min-w-28">
          <ReadonlyInput
            aria-label={`${rowLabel} amount after discount`}
            className="text-right tabular-nums"
            value={item && netAmount !== null ? formatTaka(netAmount) : null}
          />
        </TableCell>
      ) : null}
      <TableCell>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={`Clear test ${index + 1}`}
          title="Clear row"
          disabled={item === undefined && code === ""}
          onClick={clear}
        >
          <EraserIcon />
        </Button>
      </TableCell>
    </TableRow>
  )
}
