"use client"

import { PencilIcon } from "lucide-react"
import Link from "next/link"

import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  healthPackageGenderLabels,
  type HealthPackage,
  type HealthPackageLine,
} from "@/modules/shared/billing/health-packages/types"
import { cn } from "@/lib/utils"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"

/** A figure of the summary strip: its label over its amount. */
function Figure({
  label,
  paisa,
  minus = false,
  strong = false,
}: {
  label: string
  paisa: number | null
  minus?: boolean
  strong?: boolean
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className={
          strong ? "text-base font-semibold tabular-nums" : "tabular-nums"
        }
      >
        {paisa === null ? (
          "—"
        ) : (
          <>
            {minus && paisa > 0 ? "− " : null}
            <Money paisa={paisa} />
          </>
        )}
      </span>
    </div>
  )
}

/**
 * A package's exams and its needles and tubes side by side (stacked on small screens), each with
 * its count and subtotal at today's rates. Read-only: the view popup and Health Package Entry.
 */
export function HealthPackageLines({
  record,
  className,
}: {
  record: Pick<HealthPackage, "items" | "totals">
  className?: string
}) {
  const exams = record.items.filter(
    (line) => line.kind !== TestItemKind.Consumable
  )
  const vacuette = record.items.filter(
    (line) => line.kind === TestItemKind.Consumable
  )

  return (
    <div className={cn("grid gap-4 md:grid-cols-2", className)}>
      <LinesTable
        title="Exams"
        subtotal={record.totals.exam_amount}
        lines={exams}
        emptyText="No exam."
        showDepartment
      />
      <LinesTable
        title="Needles & tubes"
        subtotal={record.totals.consumable_amount}
        lines={vacuette}
        emptyText="No needle or tube."
        showDepartment={false}
      />
    </div>
  )
}

/** One column of the view: a title with its subtotal, then the lines. */
function LinesTable({
  title,
  subtotal,
  lines,
  emptyText,
  showDepartment,
}: {
  title: string
  subtotal: number
  lines: HealthPackageLine[]
  emptyText: string
  showDepartment: boolean
}) {
  const columnCount = showDepartment ? 4 : 3

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold">
          {title}{" "}
          <span className="font-normal text-muted-foreground">
            ({lines.length})
          </span>
        </h3>
        <Money paisa={subtotal} className="font-medium" />
      </div>
      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-24">Code</TableHead>
              <TableHead>Name</TableHead>
              {showDepartment ? <TableHead>Department</TableHead> : null}
              <TableHead className="w-28 text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={columnCount}
                  className="py-6 text-center text-muted-foreground"
                >
                  {emptyText}
                </TableCell>
              </TableRow>
            ) : null}
            {lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell className="text-muted-foreground">
                  {line.code}
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {line.name}
                    {line.quantity > 1 ? (
                      <span className="text-muted-foreground">
                        × {line.quantity}
                      </span>
                    ) : null}
                    {line.is_active ? null : (
                      <Badge variant="destructive">Inactive</Badge>
                    )}
                  </span>
                </TableCell>
                {showDepartment ? (
                  <TableCell className="text-muted-foreground">
                    {line.department_name ?? "—"}
                  </TableCell>
                ) : null}
                <TableCell className="text-right">
                  <Money paisa={line.amount} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}

/**
 * A package at a glance (Marketing > Health Packages, on the package's name): who it is for, its
 * delivery and status, its price against what its items cost today, then its exams and its
 * needles and tubes side by side, at today's rates. Edit opens the edit page for those who may.
 */
export function HealthPackageViewDialog({
  record,
  open,
  onOpenChange,
  editHref,
}: {
  record: HealthPackage
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Shown as an Edit button when set (the user may manage packages). */
  editHref?: string
}) {
  const { totals } = record

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{record.name}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2">
            <span>For {healthPackageGenderLabels[record.gender]}</span>
            <span aria-hidden>·</span>
            <span>Delivery {record.delivery_hours} hours</span>
            {record.is_active ? (
              <Badge variant="success">Active</Badge>
            ) : (
              <Badge variant="destructive">Inactive</Badge>
            )}
            {record.is_active && !record.is_billable ? (
              <Badge variant="warning">Not offered on bills today</Badge>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-4 rounded-lg border bg-muted/40 p-3">
          <Figure label="Total at today's rates" paisa={totals.total_amount} />
          <Figure label="Discount" paisa={totals.discount_amount} minus />
          <Figure label="Patient pays" paisa={record.package_price} strong />
        </div>

        <HealthPackageLines
          record={record}
          className="max-h-[60vh] overflow-y-auto"
        />

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
          {editHref ? (
            <Button asChild>
              <Link href={editHref}>
                <PencilIcon data-icon="inline-start" />
                Edit
              </Link>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
