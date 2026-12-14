import { ReceiptIcon } from "lucide-react"

import type { NavItem } from "@/modules/shared/layout/nav"
import {
  discountApprovalPermissions,
  refundListPermissions,
  SharedPermission,
} from "@/modules/shared/rbac/permissions"

export const billingNav: NavItem = {
  title: "Billing",
  icon: ReceiptIcon,
  items: [
    {
      title: "New Invoice Entry",
      href: "/billing/invoices/new",
      permission: SharedPermission.BillingCreate,
    },
    {
      title: "Discount approvals",
      href: "/billing/discount-approvals",
      permission: discountApprovalPermissions,
    },
    {
      title: "Due Collection",
      href: "/billing/due-collection",
      permission: SharedPermission.BillingDueCollect,
    },
    {
      title: "Refund Only",
      href: "/billing/refund-only",
      permission: SharedPermission.BillingRefund,
    },
    {
      title: "Refunded list",
      href: "/billing/refunds",
      permission: refundListPermissions,
    },
    {
      title: "Order Update",
      href: "/billing/order-update",
      permission: SharedPermission.BillingUpdate,
    },
    {
      title: "Referral Change",
      href: "/billing/referral-change",
      permission: SharedPermission.BillingReferralChange,
    },
    {
      title: "Patient Demography",
      href: "/billing/patient-demography",
      permission: SharedPermission.PatientUpdate,
    },
    {
      title: "Order Cancel",
      href: "/billing/order-cancel",
      permission: SharedPermission.BillingCancel,
    },
    {
      title: "Exam Cancel",
      href: "/billing/exam-cancel",
      permission: SharedPermission.BillingItemCancel,
    },
    {
      title: "Post Exam Add",
      href: "/billing/exam-add",
      permission: SharedPermission.BillingItemAdd,
    },
    {
      title: "Post Exam Add Approval",
      href: "/billing/exam-add-approvals",
      permission: SharedPermission.BillingItemAddApprove,
    },
    {
      title: "Post Order Discount",
      href: "/billing/post-order-discount",
      permission: SharedPermission.BillingDiscountChange,
    },
    {
      title: "Reports",
      items: [
        {
          title: "Money Receipt",
          href: "/billing/invoices",
          permission: SharedPermission.BillingView,
        },
      ],
    },
  ],
}
