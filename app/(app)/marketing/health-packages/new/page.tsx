import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { CreateHealthPackageForm } from "@/modules/shared/billing/health-packages/components/health-package-form"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Create Health Package" }

export default function NewHealthPackagePage() {
  return (
    <RequirePermission permission={SharedPermission.HealthPackageManage}>
      <PageHeader
        title="Create Health Package"
        description="Pick the exams, then press Add Vacuette for their needles and tubes."
      />
      <CreateHealthPackageForm />
    </RequirePermission>
  )
}
