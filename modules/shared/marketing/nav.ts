import { MegaphoneIcon } from "lucide-react"

import { marketingLists } from "@/modules/shared/billing/discount-references/lists"
import type { NavItem } from "@/modules/shared/layout/nav"
import { SharedPermission } from "@/modules/shared/rbac/permissions"

/** Marketing: Discount Beneficiaries (one page per discount reference list), Health Packages, Discount Policies. */
export const marketingNav: NavItem = {
  title: "Marketing",
  icon: MegaphoneIcon,
  items: [
    {
      title: "Discount Beneficiaries",
      items: marketingLists.map((list) => ({
        title: list.label,
        href: `/marketing/discount-beneficiaries/${list.slug}`,
        permission: SharedPermission.DiscountReferenceView,
      })),
    },
    {
      title: "Health Packages",
      href: "/marketing/health-packages",
      permission: SharedPermission.HealthPackageView,
    },
    {
      title: "Discount Policies",
      href: "/marketing/discount-policies",
      permission: SharedPermission.DiscountPolicyView,
    },
  ],
}
