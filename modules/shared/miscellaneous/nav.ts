import { EllipsisIcon } from "lucide-react"

import type { NavItem } from "@/modules/shared/layout/nav"
import { SharedPermission } from "@/modules/shared/rbac/permissions"

/** Miscellaneous: system screens that belong to no business module (the SMS log, …). */
export const miscellaneousNav: NavItem = {
  title: "Miscellaneous",
  icon: EllipsisIcon,
  items: [
    {
      title: "SMS log",
      href: "/miscellaneous/sms-logs",
      permission: SharedPermission.SmsLogView,
    },
  ],
}
