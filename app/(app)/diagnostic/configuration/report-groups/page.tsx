import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { ReportGroupList } from "@/modules/shared/test-catalog/report-groups/components/report-group-list"

export const metadata: Metadata = { title: "Report Groups" }

export default function ReportGroupsPage() {
  return (
    <RequirePermission permission={SharedPermission.TestItemView}>
      <PageHeader
        title="Report Groups"
        description="A bill's Group Report exams of one group print on one report page, under its header."
      />
      <ReportGroupList />
    </RequirePermission>
  )
}
