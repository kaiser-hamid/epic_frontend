"use client"

import { PencilIcon } from "lucide-react"
import Link from "next/link"

import { Money } from "@/components/money"
import { QueryError } from "@/components/query-error"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { genderLabels } from "@/modules/shared/patient/enums"
import {
  discountGroupLabels,
  testTypeLabels,
} from "@/modules/shared/test-catalog/enums"
import { testItemListHref } from "@/modules/shared/test-catalog/test-items/components/test-item-form"
import { useTestItem } from "@/modules/shared/test-catalog/test-items/queries"
import type { TestItemRecord } from "@/modules/shared/test-catalog/test-items/types"

const hours = (value: number | null) => (value === null ? null : `${value}h`)

/** The exam's own discount as the form sets it: not allowed, a rate, or the group's rate. */
function ownDiscount(record: TestItemRecord): string | null {
  if (record.discount_not_allowed) {
    return "Not allowed"
  }
  return record.discount_rate_bp === null
    ? null
    : `${record.discount_rate_bp / 100}%`
}

/**
 * The exam as the exam form saved it (code, names, pricing, delivery), read-only above the
 * Additional Settings tabs. Edit exam opens the form (`sh.test_item.update`).
 */
export function ExamDetailsCard({
  testItemId,
  canUpdate,
}: {
  testItemId: number
  canUpdate: boolean
}) {
  const query = useTestItem(testItemId)
  const record = query.data

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Exam details</CardTitle>
        {canUpdate ? (
          <CardAction>
            <Button variant="outline" size="sm" asChild>
              <Link href={`${testItemListHref}/${testItemId}/edit`}>
                <PencilIcon data-icon="inline-start" />
                Edit exam
              </Link>
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        {query.isError ? (
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        ) : !record ? (
          <Skeleton className="h-28 w-full" />
        ) : (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4 2xl:grid-cols-6">
            <Detail label="Code" value={record.code} />
            <Detail label="Name" value={record.name} wide />
            <Detail label="Short name" value={record.short_name} />
            <Detail label="Department" value={record.department.name} />
            <Detail
              label="Test type"
              value={testTypeLabels[record.test_type]}
            />
            <Detail label="Rate" value={<Money paisa={record.rate} />} />
            <Detail
              label="Discount group"
              value={
                record.discount_group
                  ? discountGroupLabels[record.discount_group]
                  : "Never discounted by a policy"
              }
            />
            <Detail label="Own discount" value={ownDiscount(record)} />
            <Detail
              label="Normal delivery"
              value={hours(record.normal_delivery_hours)}
            />
            <Detail
              label="Urgent delivery"
              value={hours(record.urgent_delivery_hours)}
            />
            <Detail
              label="Only for gender"
              value={record.gender ? genderLabels[record.gender] : "Any gender"}
            />
          </dl>
        )}
      </CardContent>
    </Card>
  )
}

function Detail({
  label,
  value,
  wide = false,
}: {
  label: string
  value: React.ReactNode | null
  wide?: boolean
}) {
  return (
    <div
      className={
        wide ? "col-span-2 flex flex-col gap-0.5" : "flex flex-col gap-0.5"
      }
    >
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium break-words">{value ?? "—"}</dd>
    </div>
  )
}
