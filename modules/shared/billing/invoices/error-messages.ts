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
  InvoiceTestTaken: "INVOICE_TEST_TAKEN",
  PatientTypeInactive: "PATIENT_TYPE_INACTIVE",
  DiscountReferenceNotFound: "DISCOUNT_REFERENCE_NOT_FOUND",
  DiscountAlreadyDecided: "DISCOUNT_ALREADY_DECIDED",
  DiscountExceedsDue: "DISCOUNT_EXCEEDS_DUE",
  InvoiceHasNoDue: "INVOICE_HAS_NO_DUE",
  CollectionItemsMismatch: "COLLECTION_ITEMS_MISMATCH",
  CollectionItemMissing: "COLLECTION_ITEM_MISSING",
  PrescriptionNotFound: "PRESCRIPTION_NOT_FOUND",
  UrgentDeliveryMismatch: "URGENT_DELIVERY_MISMATCH",
  InvoiceNotFound: "INVOICE_NOT_FOUND",
  InvoiceCancelled: "INVOICE_CANCELLED",
  PaymentExceedsDue: "PAYMENT_EXCEEDS_DUE",
  RefundAmountMismatch: "REFUND_AMOUNT_MISMATCH",
  NothingToRefund: "NOTHING_TO_REFUND",
  ApprovalPending: "APPROVAL_PENDING",
  OnlinePaymentPending: "ONLINE_PAYMENT_PENDING",
  UseOrderCancel: "USE_ORDER_CANCEL",
} as const

/**
 * `ONLINE_PAYMENT_INCOMPLETE` names both amounts and `DISCOUNT_EXCEEDS_DUE` the largest discount
 * allowed, taken from the error's context (paisa); other errors use `invoiceErrorMessages`.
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
  if (
    hasErrorCode(error, InvoiceErrorCode.DiscountExceedsDue) &&
    typeof error.context.max_amount === "number"
  ) {
    return discountExceedsDueText(error.context.max_amount)
  }
  if (
    hasErrorCode(error, InvoiceErrorCode.PaymentExceedsDue) &&
    typeof error.context.due_amount === "number"
  ) {
    return error.context.due_amount === 0
      ? "Nothing is due on this invoice."
      : `At most ${formatTaka(error.context.due_amount)} is due on this invoice.`
  }
  if (
    hasErrorCode(error, InvoiceErrorCode.RefundAmountMismatch) &&
    typeof error.context.refund_due_amount === "number"
  ) {
    return `The refund due on this invoice is now ${formatTaka(error.context.refund_due_amount)}; search it again.`
  }
  return errorMessage(error, invoiceErrorMessages)
}

/** `toPay`: what the payment link still charges. */
export function onlinePaymentIncompleteText(
  paid: number,
  toPay: number
): string {
  return `${formatTaka(paid)} paid, ${formatTaka(toPay)} still to pay online. Online invoices print once the online payment is complete.`
}

export function discountExceedsDueText(maxAmount: number): string {
  return `The discount can be at most ${formatTaka(maxAmount)}: the payable can't drop below what is already paid or charged online.`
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
    "The online payment of this invoice is not complete yet, so it can't be printed.",
  [InvoiceErrorCode.PaymentLinkNotAllowed]:
    "This invoice is already paid; no payment link is needed.",
  [InvoiceErrorCode.PaymentGatewayUnavailable]:
    "The payment gateway is not reachable right now. Try again in a moment.",
  [InvoiceErrorCode.PaymentGatewayRejected]:
    "The payment gateway refused this invoice. Please report it to IT.",
  [InvoiceErrorCode.OnlinePaymentInProgress]:
    "The patient is paying this invoice right now. Try again in a moment.",
  [InvoiceErrorCode.InvoiceTestTaken]:
    "A test on this invoice has already been taken, so it can't be cancelled.",
  [InvoiceErrorCode.PatientTypeInactive]:
    "This patient type is disabled. Pick another one.",
  [InvoiceErrorCode.DiscountReferenceNotFound]:
    "This entry is not active any more. Pick another one.",
  [InvoiceErrorCode.DiscountAlreadyDecided]:
    "This discount was already approved or rejected. The bill has been reloaded.",
  [InvoiceErrorCode.DiscountExceedsDue]:
    "The discount can't be more than the due amount.",
  [InvoiceErrorCode.InvoiceHasNoDue]:
    "Nothing is due on this invoice, so its discount can't change.",
  [InvoiceErrorCode.CollectionItemsMismatch]:
    "The needles and tubes on this bill don't match its tests. Press Add Vacuette again.",
  [InvoiceErrorCode.CollectionItemMissing]:
    "A needle or tube these tests need is not set up in the catalog. Please report it to IT.",
  [InvoiceErrorCode.PrescriptionNotFound]:
    "This invoice has no prescription photo.",
  [InvoiceErrorCode.InvoiceNotFound]:
    "No invoice of this branch has this number.",
  [InvoiceErrorCode.InvoiceCancelled]:
    "This invoice is cancelled, so it can't be changed.",
  [InvoiceErrorCode.PaymentExceedsDue]:
    "The payment can't be more than the due.",
  [InvoiceErrorCode.RefundAmountMismatch]:
    "The refund due on this invoice changed; search it again.",
  [InvoiceErrorCode.NothingToRefund]:
    "Nothing is to be refunded on this invoice.",
  [InvoiceErrorCode.ApprovalPending]:
    "The discount on this invoice waits for approval; approve or reject it first.",
  [InvoiceErrorCode.OnlinePaymentPending]:
    "This online invoice still waits for its link payment, so it can't be changed yet.",
  [InvoiceErrorCode.UseOrderCancel]:
    "This would cancel every test on the invoice; use Order Cancel instead.",
  INVALID_QUERY: "This list filter is not supported.",
  [ErrorCode.Forbidden]: "You don't have access to this bill.",
}
