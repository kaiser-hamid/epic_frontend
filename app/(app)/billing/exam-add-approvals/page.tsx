import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { ItemAdditionApprovalTable } from "@/modules/shared/billing/exam-add/components/item-addition-approval-table"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Exam Add approvals" }

export default function ExamAddApprovalsPage() {
  return (
    <RequirePermission permission={SharedPermission.BillingItemAddApprove}>
      <PageHeader title="Exam Add approvals" />
      <ItemAdditionApprovalTable />
    </RequirePermission>
  )
}
