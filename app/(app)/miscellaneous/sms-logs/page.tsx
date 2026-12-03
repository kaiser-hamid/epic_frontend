import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SmsLogTable } from "@/modules/shared/notification/sms-logs/components/sms-log-table"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "SMS log" }

export default function SmsLogsPage() {
  return (
    <RequirePermission permission={SharedPermission.SmsLogView}>
      <PageHeader
        title="SMS log"
        description="Every SMS this branch sent, and why any failed."
      />
      <SmsLogTable />
    </RequirePermission>
  )
}
