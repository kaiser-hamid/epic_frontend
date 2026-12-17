import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { CorporateCheckupInvoiceForm } from "@/modules/shared/billing/corporate-checkup-invoices/components/corporate-checkup-invoice-form"
import { InvoiceEntryToggle } from "@/modules/shared/billing/invoices/components/invoice-entry-toggle"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "New Corp. Pre-health Entry" }

export default function NewCorporateCheckupInvoicePage() {
  return (
    <RequirePermission permission={SharedPermission.BillingCreate}>
      <PageHeader
        title="New Corp. Pre-health Entry"
        actions={
          <InvoiceEntryToggle current="/billing/corporate-checkup-invoices/new" />
        }
      />
      <CorporateCheckupInvoiceForm />
    </RequirePermission>
  )
}
