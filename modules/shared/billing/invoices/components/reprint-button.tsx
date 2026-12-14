"use client"

import { useMutation } from "@tanstack/react-query"
import { PrinterIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ReasonDialog } from "@/components/reason-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { sendInvoiceToPrinter } from "@/modules/shared/billing/invoices/components/send-invoice"
import { invoiceErrorText } from "@/modules/shared/billing/invoices/error-messages"

/**
 * Reprints one receipt from the bill page (a payment's or a change's copy): logs the print and
 * sends the PDF to the report printer. A receipt printed before asks for a reason and comes out as
 * "Duplicate Copy".
 */
export function ReprintButton({
  label,
  invoiceNo,
  print,
}: {
  /** What is reprinted, e.g. "Due Collection receipt". */
  label: string
  invoiceNo: string
  print: (reprintReason?: string) => Promise<Blob>
}) {
  const [askReason, setAskReason] = useState(false)
  const reprint = useMutation({
    mutationFn: ({ reprintReason }: { reprintReason?: string }) =>
      print(reprintReason),
  })

  function send(reprintReason?: string) {
    if (reprint.isPending) {
      return
    }
    reprint.mutate(
      { reprintReason },
      {
        onSuccess: (blob) => {
          setAskReason(false)
          void sendInvoiceToPrinter(blob, invoiceNo).then((printed) => {
            if (printed) {
              toast.success(`${label} of ${invoiceNo} sent to the printer`)
            }
          })
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ReprintReasonRequired)) {
            setAskReason(true)
            return
          }
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={`Reprint ${label}`}
        onClick={() => send()}
        disabled={reprint.isPending}
      >
        {reprint.isPending ? <Spinner /> : <PrinterIcon />}
        Reprint
      </Button>
      <ReasonDialog
        open={askReason}
        onOpenChange={setAskReason}
        title={`Reprint ${label}`}
        description="This was printed before. Enter why it is being printed again; it prints as “Duplicate Copy”."
        label="Reprint reason"
        confirmLabel="Print"
        pending={reprint.isPending}
        onConfirm={(reason) => send(reason)}
      />
    </>
  )
}
