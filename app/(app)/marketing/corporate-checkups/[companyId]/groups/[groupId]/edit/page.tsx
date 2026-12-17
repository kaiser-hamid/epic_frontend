import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { parseRouteId } from "@/lib/route-params"
import { EditCheckupGroupView } from "@/modules/shared/billing/corporate-checkups/components/checkup-group-form"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Edit exam group" }

export default async function EditCorporateCheckupGroupPage({
  params,
}: PageProps<"/marketing/corporate-checkups/[companyId]/groups/[groupId]/edit">) {
  const { companyId: rawCompanyId, groupId: rawGroupId } = await params
  const companyId = parseRouteId(rawCompanyId)
  const groupId = parseRouteId(rawGroupId)
  if (companyId === null || groupId === null) {
    notFound()
  }

  return (
    <RequirePermission permission={SharedPermission.CorporateCheckupManage}>
      <EditCheckupGroupView companyId={companyId} groupId={groupId} />
    </RequirePermission>
  )
}
