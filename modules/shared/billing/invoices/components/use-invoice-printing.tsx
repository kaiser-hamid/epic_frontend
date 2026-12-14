"use client"

import { useState } from "react"
import { toast } from "sonner"

import { ReasonDialog } from "@/components/reason-dialog"
import { ErrorCode, errorMessage, hasErrorCode } from "@/lib/api-error"
import { openPdf } from "@/lib/open-pdf"
import { sendInvoiceToPrinter } from "@/modules/shared/billing/invoices/components/send-invoice"
import {
  invoiceErrorMessages,
  invoiceErrorText,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  usePreviewInvoice,
  usePrintInvoice,
} from "@/modules/shared/billing/invoices/queries"

export type InvoiceRef = { invoiceId: number; invoiceNo: string }

/**
 * Preview and print of one bill, whole or only the chosen copies (`InvoiceCopy.key`).
 *
 * - Preview opens the PDF marked "Preview" in a new tab; nothing is logged.
 * - Print logs the print and sends the PDF to the report printer. A bill printed before asks
 *   for a reason (on `REPRINT_REASON_REQUIRED`) and comes out as "Duplicate Copy".
 *
 * Render `reasonDialog` outside any dropdown menu, which unmounts its content when it closes.
 */
export function useInvoicePrinting(
  { invoiceId, invoiceNo }: InvoiceRef,
  onPrinted?: () => void
) {
  const printInvoice = usePrintInvoice()
  const previewInvoice = usePreviewInvoice()
  const [askReason, setAskReason] = useState(false)
  const [reasonCopies, setReasonCopies] = useState<string[] | undefined>()

  function print({
    reprintReason,
    copies,
  }: { reprintReason?: string; copies?: string[] } = {}) {
    if (printInvoice.isPending) {
      return
    }
    printInvoice.mutate(
      { id: invoiceId, reprintReason, copies },
      {
        onSuccess: (blob) => {
          setAskReason(false)
          onPrinted?.()
          void sendInvoiceToPrinter(blob, invoiceNo).then((printed) => {
            if (printed) {
              toast.success(`Bill ${invoiceNo} sent to the printer`)
            }
          })
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ReprintReasonRequired)) {
            setReasonCopies(copies)
            setAskReason(true)
            return
          }
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  function preview() {
    if (previewInvoice.isPending) {
      return
    }
    previewInvoice.mutate(invoiceId, {
      onSuccess: (blob) => openPreview(blob, invoiceNo),
      onError: (error) =>
        toast.error(errorMessage(error, invoiceErrorMessages)),
    })
  }

  const reasonDialog = (
    <ReasonDialog
      open={askReason}
      onOpenChange={setAskReason}
      title={`Print duplicate of ${invoiceNo}`}
      description="This bill was printed before. Enter why it is being printed again; it prints as “Duplicate Copy”."
      label="Reprint reason"
      confirmLabel="Print"
      pending={printInvoice.isPending}
      onConfirm={(reason) =>
        print({ reprintReason: reason, copies: reasonCopies })
      }
    />
  )

  return {
    print,
    preview,
    isPrinting: printInvoice.isPending,
    isPreviewing: previewInvoice.isPending,
    reasonDialog,
  }
}

/** Opens a preview PDF in a new tab, offering a link when the browser blocks it. */
export function openPreview(blob: Blob, invoiceNo: string) {
  if (!openPdf(blob)) {
    toast.warning(`Preview of ${invoiceNo} is ready`, {
      description: "The browser blocked the new tab.",
      action: { label: "Open PDF", onClick: () => openPdf(blob) },
      duration: 15_000,
    })
  }
}
