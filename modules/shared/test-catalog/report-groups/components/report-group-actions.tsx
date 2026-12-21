"use client"

import { CircleCheckIcon, CircleOffIcon, PencilIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { RowActions } from "@/components/data-table/row-actions"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { errorMessage } from "@/lib/api-error"
import { ReportGroupDialog } from "@/modules/shared/test-catalog/report-groups/components/report-group-dialog"
import { useUpdateReportGroup } from "@/modules/shared/test-catalog/report-groups/queries"
import { reportGroupValues } from "@/modules/shared/test-catalog/report-groups/schemas"
import type { ReportGroup } from "@/modules/shared/test-catalog/report-groups/types"

type DialogKind = "edit" | "status"

/** Three-dot menu of a report group row (`sh.test_item.update` only): edit, activate / deactivate. */
export function ReportGroupRowActions({
  reportGroup,
}: {
  reportGroup: ReportGroup
}) {
  const [dialog, setDialog] = useState<DialogKind | null>(null)
  const updateReportGroup = useUpdateReportGroup()
  const openChange = (kind: DialogKind) => (open: boolean) =>
    setDialog(open ? kind : null)

  function toggleStatus() {
    updateReportGroup.mutate(
      {
        id: reportGroup.id,
        values: {
          ...reportGroupValues(reportGroup),
          is_active: !reportGroup.is_active,
        },
      },
      {
        onSuccess: (saved) => {
          toast.success(
            saved.is_active
              ? `${saved.name} is active again`
              : `${saved.name} is deactivated`
          )
          setDialog(null)
        },
        onError: (error) => toast.error(errorMessage(error)),
      }
    )
  }

  return (
    <>
      <RowActions label={reportGroup.name}>
        <DropdownMenuItem onSelect={() => setDialog("edit")}>
          <PencilIcon />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant={reportGroup.is_active ? "destructive" : "default"}
          onSelect={() => setDialog("status")}
        >
          {reportGroup.is_active ? <CircleOffIcon /> : <CircleCheckIcon />}
          {reportGroup.is_active ? "Deactivate" : "Activate"}
        </DropdownMenuItem>
      </RowActions>

      {dialog === "edit" ? (
        <ReportGroupDialog
          key={reportGroup.id}
          reportGroup={reportGroup}
          open
          onOpenChange={openChange("edit")}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "status"}
        onOpenChange={openChange("status")}
        title={
          reportGroup.is_active
            ? `Deactivate ${reportGroup.name}?`
            : `Activate ${reportGroup.name}?`
        }
        description={
          reportGroup.is_active
            ? "It can no longer be picked for an exam. Exams that have it keep it, and their bills still share its page."
            : "It can be picked for exams again."
        }
        confirmLabel={reportGroup.is_active ? "Deactivate" : "Activate"}
        destructive={reportGroup.is_active}
        pending={updateReportGroup.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
