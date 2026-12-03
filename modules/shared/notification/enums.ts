/**
 * Mirrors the backend `Modules\Shared\Notification\Enums\SmsStatus`. Values must match exactly.
 * `queued` until the `sms` queue sends it, then `sent` or `failed` (with the reason).
 */
export const SmsStatus = {
  Queued: "queued",
  Sent: "sent",
  Failed: "failed",
} as const
export type SmsStatus = (typeof SmsStatus)[keyof typeof SmsStatus]

export const smsStatusLabels: Record<SmsStatus, string> = {
  queued: "Queued",
  sent: "Sent",
  failed: "Failed",
}

/**
 * What an SMS was sent for: the module-prefixed purpose enums of the backend
 * (`Modules\Shared\Billing\Enums\BillingSmsPurpose`, …). Values must match exactly.
 */
export const SmsPurpose = {
  BillingPaymentLink: "sh.billing.payment_link",
} as const
export type SmsPurpose = (typeof SmsPurpose)[keyof typeof SmsPurpose]

export const smsPurposeLabels: Record<SmsPurpose, string> = {
  "sh.billing.payment_link": "Payment link",
}

/** A purpose this UI does not know yet (a newer backend) shows as its raw value. */
export function smsPurposeLabel(purpose: string): string {
  return (
    (smsPurposeLabels as Record<string, string | undefined>)[purpose] ?? purpose
  )
}
