"use client"

import { PencilIcon, PlusIcon } from "lucide-react"
import Link from "next/link"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useCheckupGroups } from "@/modules/shared/billing/corporate-checkups/queries"
import { checkupGroupHref } from "@/modules/shared/billing/corporate-checkups/routes"
import type {
  CheckupCompany,
  CheckupGroup,
} from "@/modules/shared/billing/corporate-checkups/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"

/** Why an active group can't be billed today, or null when it can (or is inactive). */
function notBillableReason(record: CheckupGroup): string | null {
  if (!record.is_active || record.is_billable) {
    return null
  }
  if (record.totals.is_priced_above_total) {
    return "Price above today's total"
  }
  return "An item is inactive"
}

const helper = dataTableColumnHelper<CheckupGroup>()

function columnsFor(canManage: boolean) {
  return helper.columns([
    helper.accessor("name", {
      header: "Group",
      cell: ({ row }) => {
        const exams = row.original.items.filter(
          (item) => item.kind !== TestItemKind.Consumable
        )
        return (
          <div className="flex min-w-0 flex-col">
            <span className="font-medium">{row.original.name}</span>
            <span className="max-w-md truncate text-xs text-muted-foreground">
              {exams.length} {exams.length === 1 ? "exam" : "exams"}:{" "}
              {exams.map((exam) => exam.name).join(", ")}
            </span>
          </div>
        )
      },
    }),
    helper.accessor((row) => row.totals.total_amount, {
      id: "total_amount",
      header: "Total today",
      cell: (info) => <Money paisa={info.getValue()} />,
    }),
    helper.accessor("package_price", {
      header: "Group price",
      cell: (info) => <Money paisa={info.getValue()} className="font-medium" />,
    }),
    helper.accessor((row) => row.totals.discount_amount, {
      id: "discount_amount",
      header: "Discount",
      cell: (info) => <Money paisa={info.getValue() ?? 0} />,
    }),
    helper.accessor("delivery_hours", {
      header: "Delivery",
      cell: (info) => `${info.getValue()}h`,
    }),
    helper.accessor("employees_count", {
      header: "Employees",
      cell: (info) => info.getValue() ?? 0,
    }),
    helper.accessor("is_active", {
      header: "Status",
      cell: ({ row }) => {
        const reason = notBillableReason(row.original)
        return (
          <div className="flex flex-wrap gap-1">
            {row.original.is_active ? (
              <Badge variant="success">Active</Badge>
            ) : (
              <Badge variant="destructive">Inactive</Badge>
            )}
            {reason ? <Badge variant="warning">{reason}</Badge> : null}
          </div>
        )
      },
    }),
    ...(canManage
      ? [
          helper.display({
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <Button variant="ghost" size="icon-sm" asChild>
                <Link
                  href={checkupGroupHref(
                    row.original.corporate_id,
                    row.original.id
                  )}
                  aria-label={`Edit ${row.original.name}`}
                >
                  <PencilIcon />
                </Link>
              </Button>
            ),
          }),
        ]
      : []),
  ])
}

const viewerColumns = columnsFor(false)
const managerColumns = columnsFor(true)

/**
 * The company's exam groups: each one's exams, today's total, the price the company is billed per
 * employee and the discount that gives. An active group the catalog has moved away from (price
 * above today's total, an inactive item) is flagged: its employees can't be billed until it is
 * edited. Managers add and edit groups on their own page.
 */
export function CheckupGroupList({ company }: { company: CheckupCompany }) {
  const canManage = useCan(SharedPermission.CorporateCheckupManage)
  const query = useCheckupGroups(company.id)

  return (
    <div className="flex flex-col gap-4">
      {canManage ? (
        <div className="flex justify-end">
          <Button asChild>
            <Link href={checkupGroupHref(company.id)}>
              <PlusIcon data-icon="inline-start" />
              New exam group
            </Link>
          </Button>
        </div>
      ) : null}
      <DataTable
        columns={canManage ? managerColumns : viewerColumns}
        data={query.data}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        getRowId={(row) => String(row.id)}
        emptyTitle="No exam groups yet"
      />
    </div>
  )
}
