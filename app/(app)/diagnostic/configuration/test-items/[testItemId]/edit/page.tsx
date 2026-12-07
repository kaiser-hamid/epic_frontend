import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { parseRouteId } from "@/lib/route-params"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { EditTestItemView } from "@/modules/shared/test-catalog/test-items/components/edit-test-item-view"

export const metadata: Metadata = { title: "Edit exam" }

export default async function EditTestItemPage({
  params,
}: PageProps<"/diagnostic/configuration/test-items/[testItemId]/edit">) {
  const testItemId = parseRouteId((await params).testItemId)
  if (testItemId === null) {
    notFound()
  }

  return (
    <RequirePermission permission={SharedPermission.TestItemUpdate}>
      <EditTestItemView testItemId={testItemId} />
    </RequirePermission>
  )
}
