import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { parseRouteId } from "@/lib/route-params"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { TestItemSettingsView } from "@/modules/shared/test-catalog/test-item-settings/components/test-item-settings-view"

export const metadata: Metadata = { title: "Additional Settings" }

export default async function TestItemSettingsPage({
  params,
}: PageProps<"/diagnostic/configuration/test-items/[testItemId]/settings">) {
  const testItemId = parseRouteId((await params).testItemId)
  if (testItemId === null) {
    notFound()
  }

  return (
    <RequirePermission permission={SharedPermission.TestItemView}>
      <TestItemSettingsView testItemId={testItemId} />
    </RequirePermission>
  )
}
