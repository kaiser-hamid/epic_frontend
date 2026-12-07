import { PlusIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Can } from "@/modules/shared/rbac/can"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { TestItemList } from "@/modules/shared/test-catalog/test-items/components/test-item-list"

export const metadata: Metadata = { title: "Exams" }

export default function TestItemsPage() {
  return (
    <RequirePermission permission={SharedPermission.TestItemView}>
      <PageHeader
        title="Exams"
        description="Every billable item of the test catalog: exams, consumables, urgent delivery charges and services."
        actions={
          <Can permission={SharedPermission.TestItemCreate}>
            <Button asChild>
              <Link href="/diagnostic/configuration/test-items/new">
                <PlusIcon data-icon="inline-start" />
                New exam
              </Link>
            </Button>
          </Can>
        }
      />
      <TestItemList />
    </RequirePermission>
  )
}
