import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { PatientTable } from "@/modules/shared/patient/components/patient-table"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Patient Demography" }

export default function PatientDemographyPage() {
  return (
    <RequirePermission permission={SharedPermission.PatientUpdate}>
      <PageHeader title="Patient Demography" />
      <PatientTable />
    </RequirePermission>
  )
}
