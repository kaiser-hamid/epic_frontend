"use client"

import { RefreshCwIcon, SendIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { InvoiceAction, PaymentStatus } from "@/modules/shared/billing/enums"
import {
  invoiceErrorText,
  onlinePaymentIncompleteText,
} from "@/modules/shared/billing/invoices/error-messages"
import {
  useRefreshInvoicePayment,
  useResendPaymentLink,
} from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

/** Seconds Refresh waits after the 1st, 2nd, and 3rd and later unpaid answers. */
const REFRESH_COOLDOWNS = [10, 20, 30] as const

export const PAYMENT_NOT_RECEIVED_TEXT =
  "Payment not received yet. Refresh again once the patient completes the payment."

/**
 * A progressive cooldown: each unpaid answer locks Refresh a little longer (10 s, 20 s, then 30 s)
 * so the counter stays quick without spam clicks. A page reload resets it; the backend throttles
 * the endpoint as well.
 */
function useRefreshCooldown() {
  const [unpaidAnswers, setUnpaidAnswers] = useState(0)
  const [until, setUntil] = useState<number | null>(null)
  const [now, setNow] = useState(0)

  useEffect(() => {
    if (until === null) {
      return
    }
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= until) {
        setUntil(null)
      }
    }, 250)
    return () => window.clearInterval(timer)
  }, [until])

  function start() {
    const seconds =
      REFRESH_COOLDOWNS[Math.min(unpaidAnswers, REFRESH_COOLDOWNS.length - 1)]
    const current = Date.now()
    setUnpaidAnswers((count) => count + 1)
    setNow(current)
    setUntil(current + (seconds ?? 30) * 1000)
  }

  const remaining =
    until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000))

  return { remaining, start }
}

/**
 * Refresh Invoice and Resend Link for an online bill still waiting for its money, shown as the
 * backend's `allowed_actions` say (for staff who may bill). Refresh asks the gateway live; an
 * unpaid answer starts the cooldown. Renders nothing once the bill is paid.
 */
export function InvoicePaymentFollowUp({ invoice }: { invoice: Invoice }) {
  const canCollect = useCan(SharedPermission.BillingCreate)
  const refresh = useRefreshInvoicePayment()
  const resendLink = useResendPaymentLink()
  const cooldown = useRefreshCooldown()

  const canRefresh = invoice.allowed_actions.includes(InvoiceAction.Refresh)
  const canResend = invoice.allowed_actions.includes(InvoiceAction.ResendLink)
  if (!canCollect || (!canRefresh && !canResend)) {
    return null
  }

  const busy = refresh.isPending || resendLink.isPending

  function onRefresh() {
    if (busy || cooldown.remaining > 0) {
      return
    }
    refresh.mutate(invoice.id, {
      onSuccess: (record) => {
        // Once the link amount is in, the bill is `paid`, or `due` for the rest kept at the counter.
        if (
          record.payment_status === PaymentStatus.Paid ||
          record.payment_status === PaymentStatus.Due
        ) {
          toast.success(`Payment received for ${record.invoice_no}`)
          return
        }
        cooldown.start()
        if (record.payment_status === PaymentStatus.PartiallyPaid) {
          toast.warning(
            onlinePaymentIncompleteText(
              record.paid_amount,
              (record.online_payable_amount ?? record.amount) -
                record.paid_amount
            )
          )
        } else {
          toast.info(PAYMENT_NOT_RECEIVED_TEXT)
        }
      },
      onError: (error) => {
        if (hasErrorCode(error, ErrorCode.TooManyAttempts)) {
          cooldown.start()
        }
        toast.error(invoiceErrorText(error))
      },
    })
  }

  function onResendLink() {
    if (busy) {
      return
    }
    resendLink.mutate(invoice.id, {
      onSuccess: (record) =>
        toast.success(
          `A new payment link for ${record.invoice_no} was texted to the patient`
        ),
      onError: (error) => toast.error(invoiceErrorText(error)),
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canResend ? (
        <Button
          type="button"
          variant="outline"
          onClick={onResendLink}
          disabled={busy}
        >
          {resendLink.isPending ? <Spinner /> : <SendIcon />}
          Resend Link
        </Button>
      ) : null}
      {canRefresh ? (
        <Button
          type="button"
          onClick={onRefresh}
          disabled={busy || cooldown.remaining > 0}
        >
          {refresh.isPending ? <Spinner /> : <RefreshCwIcon />}
          {cooldown.remaining > 0
            ? `Refresh (${cooldown.remaining}s)`
            : "Refresh Invoice"}
        </Button>
      ) : null}
    </div>
  )
}
