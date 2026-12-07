import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { DepartmentList } from "@/modules/shared/test-catalog/departments/components/department-list"

export const metadata: Metadata = { title: "Departments" }

export default function DepartmentsPage() {
  return (
    <RequirePermission permission={SharedPermission.DepartmentView}>
      <PageHeader
        title="Departments"
        description="Test Type › Department › Exam. A process department's exams open its test type's record (e.g. a Blood Bank case); a charge department's are billed only."
      />
      <DepartmentList />
    </RequirePermission>
  )
}
