import { Settings2Icon } from "lucide-react"

import { marketingLists } from "@/modules/shared/billing/discount-references/lists"
import type { NavItem } from "@/modules/shared/layout/nav"
import { SharedPermission } from "@/modules/shared/rbac/permissions"

/** Config: master data kept by the business teams (Marketing: one page per discount reference list, …). */
export const configNav: NavItem = {
  title: "Config",
  icon: Settings2Icon,
  items: [
    {
      title: "Marketing",
      items: marketingLists.map((list) => ({
        title: list.label,
        href: `/config/marketing/${list.slug}`,
        permission: SharedPermission.DiscountReferenceView,
      })),
    },
  ],
}
