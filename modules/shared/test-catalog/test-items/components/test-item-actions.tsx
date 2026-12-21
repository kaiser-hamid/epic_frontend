"use client"

import {
  CircleCheckIcon,
  CircleOffIcon,
  PencilIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { RowActions } from "@/components/data-table/row-actions"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { errorMessage } from "@/lib/api-error"
import { TestItemKind } from "@/modules/shared/test-catalog/enums"
import { testItemListHref } from "@/modules/shared/test-catalog/test-items/components/test-item-form"
import { useUpdateTestItem } from "@/modules/shared/test-catalog/test-items/queries"
import { testItemValues } from "@/modules/shared/test-catalog/test-items/schemas"
import type { TestItemRecord } from "@/modules/shared/test-catalog/test-items/types"

/**
 * Three-dot menu of an exam row (`sh.test_item.update` only): edit, Additional Settings (exams
 * only: sample, report, vacuette and sample collections), activate / deactivate.
 */
export function TestItemRowActions({ record }: { record: TestItemRecord }) {
  const [confirming, setConfirming] = useState(false)
  const updateTestItem = useUpdateTestItem()

  function toggleStatus() {
    updateTestItem.mutate(
      {
        id: record.id,
        values: { ...testItemValues(record), is_active: !record.is_active },
      },
      {
        onSuccess: (saved) => {
          toast.success(
            saved.is_active
              ? `${saved.name} can be billed again`
              : `${saved.name} is deactivated`
          )
          setConfirming(false)
        },
        onError: (error) => toast.error(errorMessage(error)),
      }
    )
  }

  return (
    <>
      <RowActions label={record.code}>
        <DropdownMenuItem asChild>
          <Link href={`${testItemListHref}/${record.id}/edit`}>
            <PencilIcon />
            Edit
          </Link>
        </DropdownMenuItem>
        {record.kind === TestItemKind.Exam ? (
          <DropdownMenuItem asChild>
            <Link
              href={`${testItemListHref}/${record.id}/settings?tab=sample-report`}
            >
              <SlidersHorizontalIcon />
              Additional Settings
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant={record.is_active ? "destructive" : "default"}
          onSelect={() => setConfirming(true)}
        >
          {record.is_active ? <CircleOffIcon /> : <CircleCheckIcon />}
          {record.is_active ? "Deactivate" : "Activate"}
        </DropdownMenuItem>
      </RowActions>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={
          record.is_active
            ? `Deactivate ${record.name}?`
            : `Activate ${record.name}?`
        }
        description={
          record.is_active
            ? "It can no longer be billed. Bills already saved keep it."
            : "It can be billed again."
        }
        confirmLabel={record.is_active ? "Deactivate" : "Activate"}
        destructive={record.is_active}
        pending={updateTestItem.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
