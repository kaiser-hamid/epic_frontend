"use client"

import {
  CopyIcon,
  EyeIcon,
  FileImageIcon,
  FileSearchIcon,
  PrinterIcon,
} from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { RowActions, ViewRowAction } from "@/components/data-table/row-actions"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { openPdf } from "@/lib/open-pdf"
import { InvoiceCopiesDialog } from "@/modules/shared/billing/invoices/components/invoice-copies-dialog"
import {
  useInvoicePrinting,
  type InvoiceRef,
} from "@/modules/shared/billing/invoices/components/use-invoice-printing"
import { invoiceErrorMessages } from "@/modules/shared/billing/invoices/error-messages"
import {
  usePreviewCustomerCopy,
  usePreviewPrescription,
} from "@/modules/shared/billing/invoices/queries"
import { useCan } from "@/modules/shared/rbac/use-can"
import { SharedPermission } from "@/modules/shared/rbac/permissions"

/**
 * `printable`: the backend offers Print for the bill now (`allowed_actions`); an online bill not
 * yet fully paid only previews.
 */
type PrintableInvoiceRef = InvoiceRef & { printable: boolean }

/**
 * Bill page header: View Prescription (when the bill has prescription photos), Preview, Select
 * copies (show or print only some copies) and (with the print permission, once printable) Print.
 */
export function InvoicePrintButtons({
  hasPrescription,
  ...invoice
}: PrintableInvoiceRef & { hasPrescription: boolean }) {
  const canPrint = useCan(SharedPermission.BillingPrint) && invoice.printable
  const { print, preview, isPrinting, isPreviewing, reasonDialog } =
    useInvoicePrinting(invoice)
  const [choosingCopies, setChoosingCopies] = useState(false)

  return (
    <div className="flex gap-2">
      {hasPrescription ? <ViewPrescriptionButton {...invoice} /> : null}
      <Button
        type="button"
        variant="outline"
        onClick={preview}
        disabled={isPreviewing}
      >
        {isPreviewing ? <Spinner /> : <FileSearchIcon />}
        Preview
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={() => setChoosingCopies(true)}
      >
        <CopyIcon />
        Select copies
      </Button>
      {canPrint ? (
        <Button type="button" onClick={() => print()} disabled={isPrinting}>
          {isPrinting ? <Spinner /> : <PrinterIcon />}
          Print
        </Button>
      ) : null}
      {reasonDialog}
      <InvoiceCopiesDialog
        {...invoice}
        open={choosingCopies}
        onOpenChange={setChoosingCopies}
      />
    </div>
  )
}

/**
 * The invoice no as a link that opens the bill's Customer Copy (marked "Preview") as a PDF in a
 * new tab: the discount approver looks at the bill without leaving the approvals list.
 */
export function InvoiceCustomerCopyLink({ invoiceId, invoiceNo }: InvoiceRef) {
  const previewCustomerCopy = usePreviewCustomerCopy()

  function open() {
    if (previewCustomerCopy.isPending) {
      return
    }
    previewCustomerCopy.mutate(invoiceId, {
      onSuccess: (blob) => {
        if (!openPdf(blob)) {
          toast.warning(`Bill ${invoiceNo} is ready`, {
            description: "The browser blocked the new tab.",
            action: { label: "Open PDF", onClick: () => openPdf(blob) },
            duration: 15_000,
          })
        }
      },
      onError: (error) =>
        toast.error(errorMessage(error, invoiceErrorMessages)),
    })
  }

  return (
    <button
      type="button"
      onClick={open}
      disabled={previewCustomerCopy.isPending}
      className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline disabled:opacity-70"
    >
      {invoiceNo}
      {previewCustomerCopy.isPending ? <Spinner className="size-3.5" /> : null}
    </button>
  )
}

/** Opens the bill's prescription photos (one per page) as a PDF in a new tab. */
function ViewPrescriptionButton({ invoiceId, invoiceNo }: InvoiceRef) {
  const previewPrescription = usePreviewPrescription()

  function view() {
    if (previewPrescription.isPending) {
      return
    }
    previewPrescription.mutate(invoiceId, {
      onSuccess: (blob) => {
        if (!openPdf(blob)) {
          toast.warning(`Prescription of ${invoiceNo} is ready`, {
            description: "The browser blocked the new tab.",
            action: { label: "Open PDF", onClick: () => openPdf(blob) },
            duration: 15_000,
          })
        }
      },
      onError: (error) =>
        toast.error(errorMessage(error, invoiceErrorMessages)),
    })
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={view}
      disabled={previewPrescription.isPending}
    >
      {previewPrescription.isPending ? <Spinner /> : <FileImageIcon />}
      View Prescription
    </Button>
  )
}

/**
 * Money Receipt row menu: View, Preview, Select copies and (with the print permission, once
 * printable) Print duplicate.
 */
export function InvoiceRowActions(invoice: PrintableInvoiceRef) {
  const canPrint = useCan(SharedPermission.BillingPrint) && invoice.printable
  const { print, preview, reasonDialog } = useInvoicePrinting(invoice)
  const [choosingCopies, setChoosingCopies] = useState(false)

  return (
    <>
      <RowActions label={invoice.invoiceNo}>
        <ViewRowAction href={`/billing/invoices/${invoice.invoiceId}`} />
        <DropdownMenuItem onSelect={preview}>
          <EyeIcon />
          Preview
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setChoosingCopies(true)}>
          <CopyIcon />
          Select copies
        </DropdownMenuItem>
        {canPrint ? (
          <DropdownMenuItem onSelect={() => print()}>
            <PrinterIcon />
            Print duplicate
          </DropdownMenuItem>
        ) : null}
      </RowActions>
      {reasonDialog}
      <InvoiceCopiesDialog
        {...invoice}
        open={choosingCopies}
        onOpenChange={setChoosingCopies}
      />
    </>
  )
}
