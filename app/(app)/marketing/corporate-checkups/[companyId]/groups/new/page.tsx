import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { parseRouteId } from "@/lib/route-params"
import { CreateCheckupGroupView } from "@/modules/shared/billing/corporate-checkups/components/checkup-group-form"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "New exam group" }

export default async function NewCorporateCheckupGroupPage({
  params,
}: PageProps<"/marketing/corporate-checkups/[companyId]/groups/new">) {
  const companyId = parseRouteId((await params).companyId)
  if (companyId === null) {
    notFound()
  }

  return (
    <RequirePermission permission={SharedPermission.CorporateCheckupManage}>
      <CreateCheckupGroupView companyId={companyId} />
    </RequirePermission>
  )
}
