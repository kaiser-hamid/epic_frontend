"use client"

import { XCircleIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Money } from "@/components/money"
import { ReasonDialog } from "@/components/reason-dialog"
import { Button } from "@/components/ui/button"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { InvoiceAction, PaymentMethod } from "@/modules/shared/billing/enums"
import { invoiceErrorText } from "@/modules/shared/billing/invoices/error-messages"
import { useCancelInvoice } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

/**
 * Cancel Invoice (Order Cancel), with a required reason, for staff granted `sh.billing.cancel`
 * when the backend offers it (`allowed_actions`: an active bill with no test taken yet).
 * Whatever was paid becomes refund due; an online bill's payment link is closed at the gateway as
 * part of the cancel. `onCancelled` gets the cancelled bill (with its history).
 */
export function InvoiceCancelButton({
  invoice,
  onCancelled,
}: {
  invoice: Invoice
  onCancelled?: (cancelled: Invoice) => void
}) {
  const canCancel = useCan(SharedPermission.BillingCancel)
  const cancel = useCancelInvoice()
  const [open, setOpen] = useState(false)

  if (!canCancel || !invoice.allowed_actions.includes(InvoiceAction.Cancel)) {
    return null
  }

  function onConfirm(reason: string) {
    cancel.mutate(
      { id: invoice.id, reason },
      {
        onSuccess: (record) => {
          setOpen(false)
          toast.success(`Invoice ${record.invoice_no} was cancelled`)
          onCancelled?.(record)
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ValidationFailed)) {
            return
          }
          setOpen(false)
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="text-destructive"
        onClick={() => {
          cancel.reset()
          setOpen(true)
        }}
      >
        <XCircleIcon />
        Cancel Invoice
      </Button>
      <ReasonDialog
        open={open}
        onOpenChange={setOpen}
        title={`Cancel invoice ${invoice.invoice_no}?`}
        description={
          <>
            {invoice.paid_amount > 0 ? (
              <>
                <Money paisa={invoice.paid_amount} /> paid on it becomes refund
                due.{" "}
              </>
            ) : null}
            {invoice.payment_method === PaymentMethod.Online
              ? "The patient's payment link will stop working. "
              : null}
            This cannot be undone.
          </>
        }
        label="Reason for cancelling"
        confirmLabel="Cancel Invoice"
        destructive
        pending={cancel.isPending}
        error={cancel.error}
        onConfirm={onConfirm}
      />
    </>
  )
}
