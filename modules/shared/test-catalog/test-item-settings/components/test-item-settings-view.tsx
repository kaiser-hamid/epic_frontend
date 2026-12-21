"use client"

import { parseAsStringLiteral, useQueryStates } from "nuqs"

import { PageHeader } from "@/components/page-header"
import { QueryError } from "@/components/query-error"
import { Badge } from "@/components/ui/badge"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ErrorCode, hasErrorCode } from "@/lib/api-error"
import { useBreadcrumbLabel } from "@/modules/shared/layout/breadcrumbs"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import { CollectionsTab } from "@/modules/shared/test-catalog/test-item-settings/components/collections-tab"
import { ExamDetailsCard } from "@/modules/shared/test-catalog/test-item-settings/components/exam-details-card"
import { SampleReportTab } from "@/modules/shared/test-catalog/test-item-settings/components/sample-report-tab"
import { VacuetteTab } from "@/modules/shared/test-catalog/test-item-settings/components/vacuette-tab"
import { useTestItemSettings } from "@/modules/shared/test-catalog/test-item-settings/queries"

export const testItemSettingsTabs = [
  "sample-report",
  "vacuette",
  "collections",
] as const

type Tab = (typeof testItemSettingsTabs)[number]

const tabLabels: Record<Tab, string> = {
  "sample-report": "Sample & Report",
  vacuette: "Vacuette & Needle",
  collections: "Sample Collections",
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{text}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

/**
 * An exam's Additional Settings: its details from the exam form (read-only) above the tabs
 * Sample & Report | Vacuette & Needle | Sample Collections. The tab is kept in the URL (`?tab=`),
 * so a link or a reload opens the same one. Tabs keep their unsaved changes while another is
 * shown; each saves on its own. Without `sh.test_item.update` the settings are read-only.
 */
export function TestItemSettingsView({ testItemId }: { testItemId: number }) {
  const [state, setState] = useQueryStates(
    {
      tab: parseAsStringLiteral(testItemSettingsTabs).withDefault(
        "sample-report"
      ),
    },
    { history: "replace" }
  )
  const canUpdate = useCan(SharedPermission.TestItemUpdate)
  const query = useTestItemSettings(testItemId)
  useBreadcrumbLabel(String(testItemId), query.data?.code)

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-12 w-80" />
        <Skeleton className="h-9 w-96" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (query.isError) {
    if (hasErrorCode(query.error, ErrorCode.NotFound)) {
      return (
        <Message
          title="Exam not found"
          text="It may have been removed, or the link is wrong."
        />
      )
    }
    if (hasErrorCode(query.error, "TEST_ITEM_NOT_EXAM")) {
      return (
        <Message
          title="No Additional Settings"
          text="Only exams have Additional Settings."
        />
      )
    }
    return <QueryError error={query.error} onRetry={() => query.refetch()} />
  }

  const settings = query.data

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Additional Settings"
        description={`${settings.code} · ${settings.name} · ${settings.department.name}`}
        actions={
          <div className="flex gap-2">
            <Badge variant={settings.is_panel ? "default" : "secondary"}>
              {settings.is_panel ? "Panel" : "Single"}
            </Badge>
            {settings.is_active ? null : (
              <Badge variant="destructive">Inactive</Badge>
            )}
          </div>
        }
      />
      <ExamDetailsCard testItemId={testItemId} canUpdate={canUpdate} />
      <Tabs
        value={state.tab}
        onValueChange={(value) => {
          const tab = testItemSettingsTabs.find(
            (option): option is Tab => option === value
          )
          if (tab) {
            setState({ tab })
          }
        }}
      >
        <TabsList>
          {testItemSettingsTabs.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {tabLabels[tab]}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent
          value="sample-report"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <SampleReportTab settings={settings} canUpdate={canUpdate} />
        </TabsContent>
        <TabsContent
          value="vacuette"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <VacuetteTab settings={settings} canUpdate={canUpdate} />
        </TabsContent>
        <TabsContent
          value="collections"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <CollectionsTab settings={settings} canUpdate={canUpdate} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
