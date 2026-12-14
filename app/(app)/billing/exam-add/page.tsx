import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { ExamAddScreen } from "@/modules/shared/billing/exam-add/components/exam-add-screen"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Post Exam Add" }

export default function ExamAddPage() {
  return (
    <RequirePermission permission={SharedPermission.BillingItemAdd}>
      <PageHeader title="Post Exam Add" />
      <ExamAddScreen />
    </RequirePermission>
  )
}
