import type { LucideIcon } from "lucide-react"

import type { Permission } from "@/modules/shared/rbac/use-can"

/** A page link inside a module's sub menu (second or third level). */
export type NavLink = {
  title: string
  href: string
  /**
   * Required permission, or a list of which any one will do; the link is hidden without it. Omit
   * only for pages every user may see.
   */
  permission?: Permission | readonly Permission[]
}

/**
 * A collapsible group inside a module's sub menu: the third level. It has no page of its own and
 * shows while any of its links does.
 */
export type NavGroup = {
  title: string
  items: NavLink[]
}

/** An entry of a module's sub menu: a link, or a group of links (no deeper nesting). */
export type NavSubItem = NavLink | NavGroup

export function isNavGroup(item: NavSubItem): item is NavGroup {
  return "items" in item
}

/** Every link of a sub menu, groups flattened. */
export function navLinks(items: NavSubItem[]): NavLink[] {
  return items.flatMap((item) => (isNavGroup(item) ? item.items : [item]))
}

/**
 * A top-level sidebar entry with an icon. With `items` it is a collapsible
 * parent (one per business module, exported from `modules/{name}/nav.ts`);
 * without, it links to `href` directly (e.g. Dashboard).
 */
export type NavItem = {
  title: string
  icon: LucideIcon
  href?: string
  permission?: Permission
  items?: NavSubItem[]
}

/** `/blood-bank/cases` is active on `/blood-bank/cases/12/edit`, not on `/blood-bank/cases-archive`. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/"
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** The one link to highlight: the most specific match, so `/invoices/new` does not also light up `/invoices`. */
export function activeHref(
  pathname: string,
  links: NavLink[]
): string | undefined {
  return links
    .map((link) => link.href)
    .filter((href) => isActivePath(pathname, href))
    .sort((a, b) => b.length - a.length)[0]
}
