import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { ReferralChangeScreen } from "@/modules/shared/billing/referral-change/components/referral-change-screen"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Referral Change" }

export default function ReferralChangePage() {
  return (
    <RequirePermission permission={SharedPermission.BillingReferralChange}>
      <PageHeader title="Referral Change" />
      <ReferralChangeScreen />
    </RequirePermission>
  )
}
