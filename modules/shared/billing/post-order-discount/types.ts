/**
 * `InvoiceDiscountQuoteResource`: what a Post Order Discount would make of the bill. `base_amount`
 * is the bill's exams and services that may be discounted (a typed % is a share of it);
 * `max_amount` the largest extra discount allowed (never below what was paid);
 * `previous_extra_amount` the extra discount the bill has now; `bill` the totals after the change.
 */
export type InvoiceDiscountQuote = {
  base_amount: number
  max_amount: number
  previous_extra_amount: number
  extra_amount: number
  extra_percent: number
  bill: {
    subtotal_amount: number
    discount_amount: number
    amount: number
    paid_amount: number
    due_amount: number
  }
}

/** The extra discount typed: an amount in paisa or a rate in basis points, one of them. */
export type ExtraDiscountInput = { amount: number } | { rate_bp: number }
