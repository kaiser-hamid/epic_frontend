import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { PostOrderDiscountScreen } from "@/modules/shared/billing/post-order-discount/components/post-order-discount-screen"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Post Order Discount" }

export default function PostOrderDiscountPage() {
  return (
    <RequirePermission permission={SharedPermission.BillingDiscountChange}>
      <PageHeader title="Post Order Discount" />
      <PostOrderDiscountScreen />
    </RequirePermission>
  )
}
