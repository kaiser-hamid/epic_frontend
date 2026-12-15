import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { parseRouteId } from "@/lib/route-params"
import { EditHealthPackageView } from "@/modules/shared/billing/health-packages/components/edit-health-package-view"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Edit health package" }

export default async function EditHealthPackagePage({
  params,
}: PageProps<"/marketing/health-packages/[healthPackageId]/edit">) {
  const healthPackageId = parseRouteId((await params).healthPackageId)
  if (healthPackageId === null) {
    notFound()
  }

  return (
    <RequirePermission permission={SharedPermission.HealthPackageManage}>
      <EditHealthPackageView healthPackageId={healthPackageId} />
    </RequirePermission>
  )
}
