import { Settings2Icon } from "lucide-react"

import type { NavItem } from "@/modules/shared/layout/nav"
import { SharedPermission } from "@/modules/shared/rbac/permissions"

/** Config: master data kept by the business teams (Marketing: the discount reference lists, …). */
export const configNav: NavItem = {
  title: "Config",
  icon: Settings2Icon,
  items: [
    {
      title: "Marketing",
      href: "/config/marketing",
      permission: SharedPermission.DiscountReferenceView,
    },
  ],
}
