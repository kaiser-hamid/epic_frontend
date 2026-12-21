import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { CollectionTimeList } from "@/modules/shared/test-catalog/collection-times/components/collection-time-list"

export const metadata: Metadata = { title: "Collection Times" }

export default function CollectionTimesPage() {
  return (
    <RequirePermission permission={SharedPermission.TestItemView}>
      <PageHeader
        title="Collection Times"
        description="The later draws of timed exams (e.g. 2 hrs after 75 gm glucose). Each collection time of a bill takes its own needle."
      />
      <CollectionTimeList />
    </RequirePermission>
  )
}
