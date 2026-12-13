import type { DiscountApprovalStatus } from "@/modules/shared/billing/enums"
import type { LinesQuote } from "@/modules/shared/billing/invoices/components/test-lines-fields"

/**
 * `InvoiceItemAdditionQuoteResource`: the exams being added as the server would bill them, at the
 * bill's discount, and the bill after the add. `bill.due_amount` is what the patient owes once
 * they are added, before anything is paid now.
 */
export type ItemAdditionQuote = LinesQuote & {
  discount_name: string | null
  /** The bill's policy needs approval, so the new lines' discount waits for the cash in-charge. */
  requires_approval: boolean
  allows_due: boolean
  added: { subtotal_amount: number; discount_amount: number; amount: number }
  bill: {
    subtotal_amount: number
    discount_amount: number
    amount: number
    paid_amount: number
    due_amount: number
  }
}

/** `ItemAdditionApprovalResource`: one Exam Add on the approvals list. */
export type ItemAdditionApproval = {
  id: number
  invoice: {
    id: number
    invoice_no: string
    status: string
    patient: { name: string; patient_no: string; phone: string | null } | null
    discount_name: string | null
    amount: number
    paid_amount: number
    due_amount: number
  }
  items: {
    id: number
    code: string
    name: string
    status: string
    amount: number
    discount_amount: number
    net_amount: number
  }[]
  reason: string | null
  status: DiscountApprovalStatus
  requested_amount: number | null
  approved_amount: number | null
  /** While pending: `base_amount` for a typed %, `max_amount` the largest discount allowed. */
  limits: { base_amount: number; max_amount: number } | null
  decided_by: { id: number; name: string } | null
  decided_at: string | null
  decision_remark: string | null
  created_by: { id: number; name: string } | null
  created_at: string
}
