"use client"

import { TestLinesFields } from "@/modules/shared/billing/invoices/components/test-lines-fields"
import { useInvoiceFormQuote } from "@/modules/shared/billing/invoices/components/invoice-totals"
import { INVOICE_TEST_ROWS } from "@/modules/shared/billing/invoices/schemas"

/**
 * Tests billed on the invoice, in `INVOICE_TEST_ROWS` rows to start with. Item ID searches the
 * catalog by code or name; the item name and the other columns are read-only. Amounts preview the catalog rate; the totals are the server's.
 * Disc(%) and Disc(Amt) show the discount the server's quote gives each test, for information
 * only: the Amount stays the rate. A line with no discount shows a dash in both.
 *
 * An exam line's Delivery status is Normal or Urgent (Normal by default); its Delivery time is the
 * server's for that status (the exam's urgent hours when Urgent). Other lines show a dash in both.
 * Urgent lines must match the bill's urgent delivery item (DC050, DC100, DC150): the quote's warning
 * shows below the table, and saving is refused until they match.
 *
 * General and Blood Bank items may share one bill. With a Blood Bank item on it, saving also
 * opens the Blood Bank case for those items.
 *
 * Needle and tube lines come from Add Vacuette and are read-only, with their quantity; they can
 * be removed, but saving then asks for Add Vacuette again. `actions` (the form's Add Vacuette)
 * sit next to Add test.
 */
export function InvoiceTestItemsFields({
  actions,
}: {
  actions?: React.ReactNode
}) {
  const { shown } = useInvoiceFormQuote()

  return (
    <TestLinesFields
      actions={actions}
      quote={shown}
      minRows={INVOICE_TEST_ROWS}
    />
  )
}
