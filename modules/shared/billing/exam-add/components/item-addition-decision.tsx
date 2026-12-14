"use client"

import { CheckIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ReasonDialog } from "@/components/reason-dialog"
import { Button } from "@/components/ui/button"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { formatTaka } from "@/lib/format"
import { DiscountApprovalStatus } from "@/modules/shared/billing/enums"
import {
  useApproveItemAddition,
  useRejectItemAddition,
} from "@/modules/shared/billing/exam-add/queries"
import type { ItemAdditionApproval } from "@/modules/shared/billing/exam-add/types"
import { DiscountApproveDialog } from "@/modules/shared/billing/invoices/components/invoice-discount-decision"
import { invoiceErrorText } from "@/modules/shared/billing/invoices/error-messages"

/**
 * Approve (as requested, or another amount or %) and Reject (with a remark) for one Exam Add's
 * pending discount; nothing once it is decided.
 */
export function ItemAdditionDecisionButtons({
  approval,
  size = "default",
}: {
  approval: ItemAdditionApproval
  size?: "default" | "sm"
}) {
  const [approving, setApproving] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const approve = useApproveItemAddition()
  const reject = useRejectItemAddition()
  const ids = { invoiceId: approval.invoice.id, changeId: approval.id }
  const invoiceNo = approval.invoice.invoice_no

  if (approval.status !== DiscountApprovalStatus.Pending) {
    return null
  }

  function onReject(remark: string) {
    reject.mutate(
      { ...ids, remark },
      {
        onSuccess: () => {
          setRejecting(false)
          toast.success(`Discount on the exams added to ${invoiceNo} rejected`)
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ValidationFailed)) {
            return
          }
          setRejecting(false)
          toast.error(invoiceErrorText(error))
        },
      }
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" size={size} onClick={() => setApproving(true)}>
        <CheckIcon />
        Approve
      </Button>
      <Button
        type="button"
        variant="outline"
        size={size}
        className="text-destructive"
        onClick={() => {
          reject.reset()
          setRejecting(true)
        }}
      >
        <XIcon />
        Reject
      </Button>
      <DiscountApproveDialog
        open={approving}
        onOpenChange={setApproving}
        title={`Approve the discount on the exams added to ${invoiceNo}`}
        name={approval.invoice.discount_name}
        requested={approval.requested_amount ?? 0}
        maxAmount={approval.limits?.max_amount}
        onApprove={async (body) => {
          await approve.mutateAsync({ ...ids, ...body })
          toast.success(`Discount on the exams added to ${invoiceNo} approved`)
        }}
      />
      <ReasonDialog
        open={rejecting}
        onOpenChange={setRejecting}
        title={`Reject the discount on the exams added to ${invoiceNo}?`}
        description={`The ${formatTaka(approval.requested_amount ?? 0)} discount comes off the added exams and the patient owes it. This cannot be undone.`}
        label="Remark"
        confirmLabel="Reject"
        destructive
        maxLength={500}
        pending={reject.isPending}
        error={reject.error}
        onConfirm={onReject}
      />
    </div>
  )
}
