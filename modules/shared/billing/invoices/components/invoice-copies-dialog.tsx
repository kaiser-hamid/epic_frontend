"use client"

import { FileSearchIcon, PrinterIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { QueryError } from "@/components/query-error"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { errorMessage } from "@/lib/api-error"
import {
  openPreview,
  useInvoicePrinting,
  type InvoiceRef,
} from "@/modules/shared/billing/invoices/components/use-invoice-printing"
import { invoiceErrorMessages } from "@/modules/shared/billing/invoices/error-messages"
import {
  useInvoiceCopies,
  usePreviewInvoiceCopies,
} from "@/modules/shared/billing/invoices/queries"
import { useCan } from "@/modules/shared/rbac/use-can"
import { SharedPermission } from "@/modules/shared/rbac/permissions"

/**
 * Money Receipt's copy selection (the legacy "Print Foil / Department Requisition Slip"): the
 * bill's Customer Copy, Lab Copy and each Non-Lab department's slip with the tests it lists. Show
 * previews the chosen copies; Print (with the print permission, once printable) logs and prints
 * them, asking for a reason when the bill was printed before.
 */
export function InvoiceCopiesDialog({
  printable,
  open,
  onOpenChange,
  ...invoice
}: InvoiceRef & {
  printable: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const canPrint = useCan(SharedPermission.BillingPrint) && printable
  const copies = useInvoiceCopies(invoice.invoiceId, open)
  const previewCopies = usePreviewInvoiceCopies()
  const { print, isPrinting, reasonDialog } = useInvoicePrinting(invoice, () =>
    onOpenChange(false)
  )
  const [selected, setSelected] = useState<string[]>([])

  const keys = copies.data?.map((copy) => copy.key) ?? []
  const chosen = keys.filter((key) => selected.includes(key))
  const allChosen = keys.length > 0 && chosen.length === keys.length

  function toggle(key: string, checked: boolean) {
    setSelected((current) =>
      checked ? [...current, key] : current.filter((item) => item !== key)
    )
  }

  function show() {
    if (previewCopies.isPending) {
      return
    }
    previewCopies.mutate(
      { id: invoice.invoiceId, copies: chosen },
      {
        onSuccess: (blob) => openPreview(blob, invoice.invoiceNo),
        onError: (error) =>
          toast.error(errorMessage(error, invoiceErrorMessages)),
      }
    )
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Copies of {invoice.invoiceNo}</DialogTitle>
            <DialogDescription>
              Choose the copies to show or print.
            </DialogDescription>
          </DialogHeader>

          {copies.isError ? (
            <QueryError error={copies.error} onRetry={() => copies.refetch()} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      aria-label="Select all copies"
                      disabled={keys.length === 0}
                      checked={
                        allChosen
                          ? true
                          : chosen.length > 0
                            ? "indeterminate"
                            : false
                      }
                      onCheckedChange={(checked) =>
                        setSelected(checked === true ? keys : [])
                      }
                    />
                  </TableHead>
                  <TableHead>Copy</TableHead>
                  <TableHead>Tests</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {copies.isPending
                  ? Array.from({ length: 3 }, (_, index) => (
                      <TableRow key={index}>
                        <TableCell colSpan={3}>
                          <Skeleton className="h-5 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : copies.data.map((copy) => (
                      <TableRow key={copy.key}>
                        <TableCell className="align-top">
                          <Checkbox
                            aria-label={`Select ${copy.department ?? copy.title}`}
                            checked={chosen.includes(copy.key)}
                            onCheckedChange={(checked) =>
                              toggle(copy.key, checked === true)
                            }
                          />
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="flex flex-col">
                            <span className="font-medium">{copy.title}</span>
                            {copy.department ? (
                              <span className="text-xs text-muted-foreground">
                                {copy.department}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <ul className="flex flex-col gap-0.5">
                            {copy.tests.map((test) => (
                              <li key={test}>{test}</li>
                            ))}
                          </ul>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="outline"
              onClick={show}
              disabled={chosen.length === 0 || previewCopies.isPending}
            >
              {previewCopies.isPending ? <Spinner /> : <FileSearchIcon />}
              Show
            </Button>
            {canPrint ? (
              <Button
                type="button"
                onClick={() => print({ copies: chosen })}
                disabled={chosen.length === 0 || isPrinting}
              >
                {isPrinting ? <Spinner /> : <PrinterIcon />}
                Print
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {reasonDialog}
    </>
  )
}
