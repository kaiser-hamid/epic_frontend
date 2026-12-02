import { ErrorCode, errorMessage, hasErrorCode } from "@/lib/api-error"
import { formatTaka } from "@/lib/format"

/** Bill error codes (backend `errorCode()` values). */
export const InvoiceErrorCode = {
  DiscountPolicyNotAllowed: "DISCOUNT_POLICY_NOT_ALLOWED",
  DueNotAllowed: "DUE_NOT_ALLOWED",
  IdempotencyKeyReused: "IDEMPOTENCY_KEY_REUSED",
  InvoiceNoTaken: "INVOICE_NO_TAKEN",
  PaidAmountExceedsPayable: "PAID_AMOUNT_EXCEEDS_PAYABLE",
  ModuleNotEnabledForBranch: "MODULE_NOT_ENABLED_FOR_BRANCH",
  ServicesNotCombinable: "SERVICES_NOT_COMBINABLE",
  OnlinePaymentIncomplete: "ONLINE_PAYMENT_INCOMPLETE",
  PaymentLinkNotAllowed: "PAYMENT_LINK_NOT_ALLOWED",
  PaymentGatewayUnavailable: "PAYMENT_GATEWAY_UNAVAILABLE",
  PaymentGatewayRejected: "PAYMENT_GATEWAY_REJECTED",
  OnlinePaymentInProgress: "ONLINE_PAYMENT_IN_PROGRESS",
  InvoiceHasPayment: "INVOICE_HAS_PAYMENT",
  InvoiceOpenedRecord: "INVOICE_OPENED_RECORD",
} as const

/**
 * `ONLINE_PAYMENT_INCOMPLETE` names both amounts, taken from the error's context (paisa); other
 * errors use `invoiceErrorMessages`.
 */
export function invoiceErrorText(error: unknown): string {
  if (
    hasErrorCode(error, InvoiceErrorCode.OnlinePaymentIncomplete) &&
    typeof error.context.paid_amount === "number" &&
    typeof error.context.due_amount === "number"
  ) {
    return onlinePaymentIncompleteText(
      error.context.paid_amount,
      error.context.due_amount
    )
  }
  return errorMessage(error, invoiceErrorMessages)
}

export function onlinePaymentIncompleteText(paid: number, due: number): string {
  return `${formatTaka(paid)} paid, ${formatTaka(due)} due. Online invoices cannot be printed with a due amount.`
}

export const invoiceErrorMessages: Partial<Record<string, string>> = {
  [InvoiceErrorCode.DiscountPolicyNotAllowed]:
    "This discount is not available for the selected patient type.",
  [InvoiceErrorCode.DueNotAllowed]:
    "This patient type must pay the full amount; the bill can't be left due.",
  [InvoiceErrorCode.IdempotencyKeyReused]:
    "This form was already submitted by another user. Reload the page to start a new bill.",
  [InvoiceErrorCode.InvoiceNoTaken]: "This invoice number is already used.",
  [InvoiceErrorCode.PaidAmountExceedsPayable]:
    "The paid amount can't be more than the payable.",
  [InvoiceErrorCode.ModuleNotEnabledForBranch]:
    "This branch does not run a blood bank, so Blood Bank tests cannot be billed here.",
  [InvoiceErrorCode.ServicesNotCombinable]:
    "One bill, one Blood Bank service: Autologous PRP or Therapeutic Phlebotomy is billed on its own, without components or another procedure.",
  [InvoiceErrorCode.OnlinePaymentIncomplete]:
    "This online invoice is not fully paid yet, so it can't be printed.",
  [InvoiceErrorCode.PaymentLinkNotAllowed]:
    "This invoice is already paid; no payment link is needed.",
  [InvoiceErrorCode.PaymentGatewayUnavailable]:
    "The payment gateway is not reachable right now. Try again in a moment.",
  [InvoiceErrorCode.PaymentGatewayRejected]:
    "The payment gateway refused this invoice. Please report it to IT.",
  [InvoiceErrorCode.OnlinePaymentInProgress]:
    "The patient is paying this invoice right now. Try again in a moment.",
  [InvoiceErrorCode.InvoiceHasPayment]:
    "Money was already paid on this invoice, so it can't be cancelled.",
  [InvoiceErrorCode.InvoiceOpenedRecord]:
    "This invoice opened a Blood Bank case, so it can't be cancelled.",
  INVALID_QUERY: "This list filter is not supported.",
  [ErrorCode.Forbidden]: "You don't have access to this bill.",
}
