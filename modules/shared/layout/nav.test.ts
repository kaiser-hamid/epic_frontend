import { HomeIcon, ListIcon } from "lucide-react"
import { describe, expect, it } from "vitest"

import type { Me } from "@/modules/shared/auth/types"
import { buildCrumbs } from "@/modules/shared/layout/breadcrumbs"
import { activeHref, type NavItem } from "@/modules/shared/layout/nav"
import { visibleNavItems } from "@/modules/shared/layout/nav-main"

const navItems: NavItem[] = [
  { title: "Dashboard", href: "/", icon: HomeIcon },
  {
    title: "Blood Bank",
    icon: ListIcon,
    items: [
      { title: "Cases", href: "/blood-bank/cases", permission: "bb.case.view" },
      { title: "Units", href: "/blood-bank/units", permission: "bb.unit.view" },
    ],
  },
]

function me(permissions: string[], isSuperAdmin = false): Me {
  return {
    user: {
      id: 1,
      employee_id: null,
      name: "Test",
      username: "test",
      designation: null,
    },
    branch: { id: 1, code: "B1", name: "Branch" },
    permissions,
    is_super_admin: isSuperAdmin,
    must_change_password: false,
  }
}

describe("visibleNavItems", () => {
  it("keeps only permitted links and drops parents left empty", () => {
    expect(visibleNavItems(navItems, me(["bb.case.view"]))).toEqual([
      navItems[0],
      { ...navItems[1], items: [navItems[1]?.items?.[0]] },
    ])
    expect(visibleNavItems(navItems, me([]))).toEqual([navItems[0]])
  })

  it("shows a link that takes any of several permissions to a user holding one", () => {
    const anyOf: NavItem = {
      title: "Billing",
      icon: ListIcon,
      items: [
        {
          title: "Approvals",
          href: "/billing/discount-approvals",
          permission: ["a.approve", "b.approve"],
        },
      ],
    }

    expect(visibleNavItems([anyOf], me(["b.approve"]))).toEqual([anyOf])
    expect(visibleNavItems([anyOf], me(["c.approve"]))).toEqual([])
  })

  it("shows everything to a super admin", () => {
    expect(visibleNavItems(navItems, me([], true))).toEqual(navItems)
  })

  it("filters a group's links and drops a group left empty", () => {
    expect(visibleNavItems([configNav], me(["m.view"]))).toEqual([
      {
        ...configNav,
        items: [
          {
            title: "Marketing",
            items: [
              {
                title: "Labs",
                href: "/config/marketing/labs",
                permission: "m.view",
              },
            ],
          },
        ],
      },
    ])
    expect(visibleNavItems([configNav], me(["u.view"]))).toEqual([
      {
        ...configNav,
        items: [
          { title: "Users", href: "/config/users", permission: "u.view" },
        ],
      },
    ])
    expect(visibleNavItems([configNav], me([]))).toEqual([])
  })
})

const configNav: NavItem = {
  title: "Config",
  icon: ListIcon,
  items: [
    {
      title: "Marketing",
      items: [
        { title: "Labs", href: "/config/marketing/labs", permission: "m.view" },
        {
          title: "Vendors",
          href: "/config/marketing/vendors",
          permission: "v.view",
        },
      ],
    },
    { title: "Users", href: "/config/users", permission: "u.view" },
  ],
}

describe("activeHref", () => {
  const links = [
    { title: "New Invoice Entry", href: "/billing/invoices/new" },
    { title: "Money Receipt", href: "/billing/invoices" },
  ]

  it("picks only the most specific link", () => {
    expect(activeHref("/billing/invoices/new", links)).toBe(
      "/billing/invoices/new"
    )
    expect(activeHref("/billing/invoices/12", links)).toBe("/billing/invoices")
    expect(activeHref("/billing/invoices-archive", links)).toBeUndefined()
  })
})

describe("buildCrumbs", () => {
  it("builds module, page and trailing segments, linking all but the last", () => {
    expect(buildCrumbs("/blood-bank/cases/12/edit", navItems)).toEqual([
      { label: "Blood Bank" },
      { label: "Cases", href: "/blood-bank/cases" },
      { label: "#12", href: "/blood-bank/cases/12" },
      { label: "Edit" },
    ])
  })

  it("uses labels registered by pages for raw segments", () => {
    expect(
      buildCrumbs("/blood-bank/cases/12", navItems, { "12": "BB-0012" })
    ).toEqual([
      { label: "Blood Bank" },
      { label: "Cases", href: "/blood-bank/cases" },
      { label: "BB-0012" },
    ])
  })

  it("puts a group's title between the module and the page", () => {
    expect(buildCrumbs("/config/marketing/labs", [configNav])).toEqual([
      { label: "Config" },
      { label: "Marketing" },
      { label: "Labs" },
    ])
  })

  it("shows the dashboard at the root", () => {
    expect(buildCrumbs("/", navItems)).toEqual([{ label: "Dashboard" }])
  })
})
