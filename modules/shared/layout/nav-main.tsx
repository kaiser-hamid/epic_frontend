"use client"

import { ChevronRightIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment } from "react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { useMe } from "@/modules/shared/auth/queries"
import {
  activeHref,
  isActivePath,
  isNavGroup,
  navLinks,
  type NavGroup,
  type NavItem,
  type NavLink,
  type NavSubItem,
} from "@/modules/shared/layout/nav"
import { allows } from "@/modules/shared/rbac/use-can"
import type { Me } from "@/modules/shared/auth/types"

/** The current page: a gold line on the left. */
const markerClasses =
  "relative before:absolute before:inset-y-1 before:left-0 before:hidden before:w-0.75 before:bg-sidebar-marker data-active:before:block"

/** The current page, or the parent it is under: a gold icon. */
const activeIconClasses = "data-active:[&>svg:first-child]:text-sidebar-marker"

/** Drops links the user lacks permission for, then groups and parents left without links. */
export function visibleNavItems(
  items: NavItem[],
  me: Me | null | undefined
): NavItem[] {
  const permitted = (entry: { permission?: string | readonly string[] }) =>
    entry.permission === undefined ||
    (typeof entry.permission === "string"
      ? [entry.permission]
      : entry.permission
    ).some((permission) => allows(me, permission))

  return items.flatMap((item) => {
    if (!permitted(item)) {
      return []
    }
    if (!item.items) {
      return [item]
    }
    const subItems = item.items.flatMap((subItem): NavSubItem[] => {
      if (!isNavGroup(subItem)) {
        return permitted(subItem) ? [subItem] : []
      }
      const links = subItem.items.filter(permitted)
      return links.length > 0 ? [{ ...subItem, items: links }] : []
    })
    return subItems.length > 0 ? [{ ...item, items: subItems }] : []
  })
}

/**
 * sidebar-07 navigation: icon parents that expand into a sub menu with a
 * vertical guide line; a sub menu entry may itself be a collapsible group of
 * links (third level). In icon-only mode a parent opens its links in a
 * dropdown to the right instead, each group as a labelled section.
 */
export function NavMain({ items }: { items: NavItem[] }) {
  const pathname = usePathname()
  const { data: me } = useMe()

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Menu</SidebarGroupLabel>
      <SidebarMenu>
        {visibleNavItems(items, me).map((item) =>
          item.items ? (
            <NavParent
              key={item.title}
              item={item}
              subItems={item.items}
              pathname={pathname}
            />
          ) : (
            <NavLinkItem key={item.title} item={item} pathname={pathname} />
          )
        )}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function NavLinkItem({ item, pathname }: { item: NavItem; pathname: string }) {
  const Icon = item.icon
  const href = item.href ?? "/"

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={isActivePath(pathname, href)}
        tooltip={item.title}
        className={cn(markerClasses, activeIconClasses)}
      >
        <Link href={href}>
          <Icon />
          <span>{item.title}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function NavParent({
  item,
  subItems,
  pathname,
}: {
  item: NavItem
  subItems: NavSubItem[]
  pathname: string
}) {
  const { state, isMobile } = useSidebar()
  const Icon = item.icon
  const currentHref = activeHref(pathname, navLinks(subItems))
  const active = currentHref !== undefined

  if (state === "collapsed" && !isMobile) {
    return (
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              isActive={active}
              tooltip={item.title}
              className={cn(markerClasses, activeIconClasses)}
            >
              <Icon />
              <span>{item.title}</span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="min-w-48">
            <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {subItems.map((subItem, index) => {
              const previous = subItems[index - 1]
              // A group is set apart from whatever comes before and after it.
              const separated =
                previous !== undefined &&
                (isNavGroup(subItem) || isNavGroup(previous))

              return (
                <Fragment
                  key={isNavGroup(subItem) ? subItem.title : subItem.href}
                >
                  {separated ? <DropdownMenuSeparator /> : null}
                  {isNavGroup(subItem) ? (
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="text-xs text-muted-foreground">
                        {subItem.title}
                      </DropdownMenuLabel>
                      {subItem.items.map((link) => (
                        <DropdownMenuItem
                          key={link.href}
                          asChild
                          className="pl-4"
                        >
                          <Link href={link.href}>{link.title}</Link>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                  ) : (
                    <DropdownMenuItem asChild>
                      <Link href={subItem.href}>{subItem.title}</Link>
                    </DropdownMenuItem>
                  )}
                </Fragment>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    )
  }

  return (
    <Collapsible asChild defaultOpen={active} className="group/collapsible">
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          {/* Closed, it stands in for the page inside it; open, that page's own link is marked instead. */}
          <SidebarMenuButton
            isActive={active}
            tooltip={item.title}
            className={cn(
              markerClasses,
              activeIconClasses,
              "group-data-[state=open]/collapsible:not-hover:bg-transparent group-data-[state=open]/collapsible:before:hidden"
            )}
          >
            <Icon />
            <span>{item.title}</span>
            <ChevronRightIcon className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {subItems.map((subItem) =>
              isNavGroup(subItem) ? (
                <NavSubGroup
                  key={subItem.title}
                  group={subItem}
                  currentHref={currentHref}
                />
              ) : (
                <NavSubLink
                  key={subItem.href}
                  link={subItem}
                  currentHref={currentHref}
                />
              )
            )}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

function NavSubLink({
  link,
  currentHref,
}: {
  link: NavLink
  currentHref: string | undefined
}) {
  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton
        asChild
        isActive={link.href === currentHref}
        className={cn(markerClasses, "data-active:font-medium")}
      >
        <Link href={link.href}>
          <span>{link.title}</span>
        </Link>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  )
}

/** Third level: a sub menu entry that opens its own links, open by itself on one of their pages. */
function NavSubGroup({
  group,
  currentHref,
}: {
  group: NavGroup
  currentHref: string | undefined
}) {
  const active = group.items.some((link) => link.href === currentHref)

  return (
    <Collapsible asChild defaultOpen={active} className="group/sub-collapsible">
      <SidebarMenuSubItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuSubButton asChild>
            <button type="button" className="w-full">
              <span className="truncate">{group.title}</span>
              <ChevronRightIcon className="ml-auto transition-transform duration-200 group-data-[state=open]/sub-collapsible:rotate-90" />
            </button>
          </SidebarMenuSubButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub className="mr-0 pr-0">
            {group.items.map((link) => (
              <NavSubLink
                key={link.href}
                link={link}
                currentHref={currentHref}
              />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuSubItem>
    </Collapsible>
  )
}
