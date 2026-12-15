import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { CareOfField } from "@/modules/blood-bank/cases/components/care-of-field"
import { InvoiceEntryToggle } from "@/modules/shared/billing/invoices/components/invoice-entry-toggle"
import { InvoiceForm } from "@/modules/shared/billing/invoices/components/invoice-form"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { TestType } from "@/modules/shared/test-catalog/enums"

export const metadata: Metadata = { title: "New invoice" }

/** Each test type module's own bill fields, from that module (composed here, in `app/`). */
const testTypeDetails = {
  [TestType.BloodBank]: <CareOfField name="test_type_details.care_type" />,
}

export default function NewInvoicePage() {
  return (
    <RequirePermission permission={SharedPermission.BillingCreate}>
      <PageHeader
        title="New Invoice Entry"
        actions={<InvoiceEntryToggle current="/billing/invoices/new" />}
      />
      <InvoiceForm testTypeDetails={testTypeDetails} />
    </RequirePermission>
  )
}
