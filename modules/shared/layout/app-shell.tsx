"use client"

import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { AuthGate } from "@/modules/shared/auth/components/auth-gate"
import { AppSidebar } from "@/modules/shared/layout/app-sidebar"
import {
  AppBreadcrumbs,
  BreadcrumbLabelProvider,
} from "@/modules/shared/layout/breadcrumbs"
import type { NavItem } from "@/modules/shared/layout/nav"

/** Authenticated layout (shadcn sidebar-07): auth gate, sidebar, header with trigger + breadcrumbs, content. */
export function AppShell({
  navItems,
  children,
}: {
  navItems: NavItem[]
  children: React.ReactNode
}) {
  return (
    <AuthGate>
      <BreadcrumbLabelProvider>
        <SidebarProvider>
          <AppSidebar navItems={navItems} />
          <SidebarInset className="bg-canvas dark:bg-background">
            <header className="flex h-10 shrink-0 items-center gap-2 border-b bg-card">
              <div className="flex items-center gap-2 px-3">
                <SidebarTrigger className="-ml-1" />
                <Separator
                  orientation="vertical"
                  className="mr-2 data-[orientation=vertical]:h-4"
                />
                <AppBreadcrumbs navItems={navItems} />
              </div>
            </header>
            <main className="flex flex-1 flex-col gap-3 p-3">{children}</main>
          </SidebarInset>
        </SidebarProvider>
      </BreadcrumbLabelProvider>
    </AuthGate>
  )
}
