import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { CheckupCompanyList } from "@/modules/shared/billing/corporate-checkups/components/checkup-company-list"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Corporate Checkups" }

export default function CorporateCheckupsPage() {
  return (
    <RequirePermission permission={SharedPermission.CorporateCheckupView}>
      <PageHeader
        title="Corporate Checkups"
        description="Companies that send their employees for a pre-health checkup: their exam groups and employees. The company is billed each group's fixed price."
      />
      <CheckupCompanyList />
    </RequirePermission>
  )
}
