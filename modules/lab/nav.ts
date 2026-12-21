import { MicroscopeIcon } from "lucide-react"

import { LabPermission } from "@/modules/lab/permissions"
import type { NavItem } from "@/modules/shared/layout/nav"

export const labNav: NavItem = {
  title: "Pathology",
  icon: MicroscopeIcon,
  items: [
    {
      title: "Sample Collection",
      href: "/lab/sample-collection",
      permission: LabPermission.SampleView,
    },
  ],
}
