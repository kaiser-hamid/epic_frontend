import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { ExamCancelScreen } from "@/modules/shared/billing/exam-cancel/components/exam-cancel-screen"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Exam Cancel" }

export default function ExamCancelPage() {
  return (
    <RequirePermission permission={SharedPermission.BillingItemCancel}>
      <PageHeader title="Exam Cancel" />
      <ExamCancelScreen />
    </RequirePermission>
  )
}
