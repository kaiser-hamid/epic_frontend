import { PlusIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { HealthPackageList } from "@/modules/shared/billing/health-packages/components/health-package-list"
import { Can } from "@/modules/shared/rbac/can"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Health Packages" }

export default function HealthPackagesPage() {
  return (
    <RequirePermission permission={SharedPermission.HealthPackageView}>
      <PageHeader
        title="Health Packages"
        description="Exams sold together at a fixed price, for every branch. The total and discount follow today's catalog rates."
        actions={
          <Can permission={SharedPermission.HealthPackageManage}>
            <Button asChild>
              <Link href="/marketing/health-packages/new">
                <PlusIcon data-icon="inline-start" />
                New package
              </Link>
            </Button>
          </Can>
        }
      />
      <HealthPackageList />
    </RequirePermission>
  )
}
