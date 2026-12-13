"use client"

import { toast } from "sonner"

import { sendInvoiceToPrinter } from "@/modules/shared/billing/invoices/components/send-invoice"
import { invoiceErrorText } from "@/modules/shared/billing/invoices/error-messages"
import { usePrintInvoicePayment } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"

/**
 * Logs and prints a just-saved payment's or refund's receipt (the bill's updated Customer Copy,
 * its original) on the report printer (Due Collection, Refund Only). Allowed to whoever took the
 * payment, even without the print permission; if the print service fails, the PDF opens in a tab.
 */
export function usePaymentReceipt(invoice: Invoice | null) {
  const printPayment = usePrintInvoicePayment()

  function print(paymentId: number) {
    if (invoice === null || printPayment.isPending) {
      return
    }
    const { id, invoice_no: invoiceNo } = invoice
    printPayment.mutate(
      { invoiceId: id, paymentId },
      {
        onSuccess: (blob) => {
          void sendInvoiceToPrinter(blob, invoiceNo).then((printed) => {
            if (printed) {
              toast.success(`Receipt of ${invoiceNo} sent to the printer`)
            }
          })
        },
        onError: (error) => toast.error(invoiceErrorText(error)),
      }
    )
  }

  return { print, isPrinting: printPayment.isPending }
}
