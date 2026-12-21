import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { LabPermission } from "@/modules/lab/permissions"
import { SampleCollectionScreen } from "@/modules/lab/samples/components/sample-collection-screen"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Pathology sample collection" }

export default function LabSampleCollectionPage() {
  return (
    <RequirePermission permission={LabPermission.SampleView}>
      <PageHeader
        title="Sample Collection"
        description="Collect a bill's tubes, split exams onto a new LAB No and print tube labels."
      />
      <SampleCollectionScreen />
    </RequirePermission>
  )
}
