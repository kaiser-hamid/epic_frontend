import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { HealthPackageInvoiceForm } from "@/modules/shared/billing/health-package-invoices/components/health-package-invoice-form"
import { InvoiceEntryToggle } from "@/modules/shared/billing/invoices/components/invoice-entry-toggle"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "New Health Package Entry" }

export default function NewHealthPackageInvoicePage() {
  return (
    <RequirePermission permission={SharedPermission.BillingCreate}>
      <PageHeader
        title="New Health Package Entry"
        actions={
          <InvoiceEntryToggle current="/billing/health-package-invoices/new" />
        }
      />
      <HealthPackageInvoiceForm />
    </RequirePermission>
  )
}
