import { MicroscopeIcon } from "lucide-react"

import type { NavItem } from "@/modules/shared/layout/nav"
import { SharedPermission } from "@/modules/shared/rbac/permissions"

/**
 * Diagnostic System: Configuration (the test catalog's test items, shown as "Exams",
 * consumables, urgent delivery items, the exam setup's sample types, collection times and report
 * groups, and departments), …
 */
export const diagnosticNav: NavItem = {
  title: "Diagnostic System",
  icon: MicroscopeIcon,
  items: [
    {
      title: "Configuration",
      items: [
        {
          title: "Exams",
          href: "/diagnostic/configuration/test-items",
          permission: SharedPermission.TestItemView,
        },
        {
          title: "Consumables",
          href: "/diagnostic/configuration/consumables",
          permission: SharedPermission.TestItemView,
        },
        {
          title: "Urgent Delivery",
          href: "/diagnostic/configuration/urgent-delivery-items",
          permission: SharedPermission.TestItemView,
        },
        {
          title: "Sample Types",
          href: "/diagnostic/configuration/sample-types",
          permission: SharedPermission.TestItemView,
        },
        {
          title: "Collection Times",
          href: "/diagnostic/configuration/collection-times",
          permission: SharedPermission.TestItemView,
        },
        {
          title: "Report Groups",
          href: "/diagnostic/configuration/report-groups",
          permission: SharedPermission.TestItemView,
        },
        {
          title: "Departments",
          href: "/diagnostic/configuration/departments",
          permission: SharedPermission.DepartmentView,
        },
      ],
    },
  ],
}
