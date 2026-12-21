import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { SampleTypeList } from "@/modules/shared/test-catalog/sample-types/components/sample-type-list"

export const metadata: Metadata = { title: "Sample Types" }

export default function SampleTypesPage() {
  return (
    <RequirePermission permission={SharedPermission.TestItemView}>
      <PageHeader
        title="Sample Types"
        description="What an exam's sample is (Blood, Urine, Sputum). Exams of different sample types never share a tube."
      />
      <SampleTypeList />
    </RequirePermission>
  )
}
