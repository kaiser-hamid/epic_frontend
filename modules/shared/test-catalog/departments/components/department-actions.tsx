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
import { DepartmentDialog } from "@/modules/shared/test-catalog/departments/components/department-dialog"
import { useUpdateDepartment } from "@/modules/shared/test-catalog/departments/queries"
import { departmentValues } from "@/modules/shared/test-catalog/departments/schemas"
import type { Department } from "@/modules/shared/test-catalog/departments/types"

type DepartmentDialogKind = "edit" | "status"

/** Three-dot menu of a department row (`sh.department.update` only): edit, activate / deactivate. */
export function DepartmentRowActions({
  department,
}: {
  department: Department
}) {
  const [dialog, setDialog] = useState<DepartmentDialogKind | null>(null)
  const updateDepartment = useUpdateDepartment()
  const openChange = (kind: DepartmentDialogKind) => (open: boolean) =>
    setDialog(open ? kind : null)

  function toggleStatus() {
    updateDepartment.mutate(
      {
        id: department.id,
        values: {
          ...departmentValues(department),
          is_active: !department.is_active,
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
      <RowActions label={department.code}>
        <DropdownMenuItem onSelect={() => setDialog("edit")}>
          <PencilIcon />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant={department.is_active ? "destructive" : "default"}
          onSelect={() => setDialog("status")}
        >
          {department.is_active ? <CircleOffIcon /> : <CircleCheckIcon />}
          {department.is_active ? "Deactivate" : "Activate"}
        </DropdownMenuItem>
      </RowActions>

      {dialog === "edit" ? (
        <DepartmentDialog
          key={department.id}
          department={department}
          open
          onOpenChange={openChange("edit")}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "status"}
        onOpenChange={openChange("status")}
        title={
          department.is_active
            ? `Deactivate ${department.name}?`
            : `Activate ${department.name}?`
        }
        description={
          department.is_active
            ? "New or moved test items can no longer be put under it. Its test items stay billable until they are deactivated themselves."
            : "Test items can be put under it again."
        }
        confirmLabel={department.is_active ? "Deactivate" : "Activate"}
        destructive={department.is_active}
        pending={updateDepartment.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
