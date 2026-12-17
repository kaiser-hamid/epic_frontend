"use client"

import { LockIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { RowActions } from "@/components/data-table/row-actions"
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { errorMessage } from "@/lib/api-error"
import { CorporateEmployeeDialog } from "@/modules/shared/billing/corporate-checkups/components/corporate-employee-dialog"
import { corporateCheckupErrorMessages } from "@/modules/shared/billing/corporate-checkups/error-messages"
import { useDeleteCorporateEmployee } from "@/modules/shared/billing/corporate-checkups/queries"
import type {
  CheckupGroup,
  CorporateEmployee,
} from "@/modules/shared/billing/corporate-checkups/types"

/**
 * Three-dot menu of an employee row (`sh.corporate_checkup.manage` only): edit and delete. A
 * billed employee (`is_locked`) can be neither until their checkup bill is cancelled; the menu
 * says so with the bill number.
 */
export function CorporateEmployeeRowActions({
  record,
  groups,
}: {
  record: CorporateEmployee
  groups: readonly CheckupGroup[]
}) {
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null)
  const deleteEmployee = useDeleteCorporateEmployee()

  function remove() {
    deleteEmployee.mutate(
      { companyId: record.corporate_id, id: record.id },
      {
        onSuccess: () => {
          toast.success(`${record.name} is deleted`)
          setDialog(null)
        },
        onError: (error) =>
          toast.error(errorMessage(error, corporateCheckupErrorMessages)),
      }
    )
  }

  return (
    <>
      <RowActions label={record.employee_code}>
        {record.checkup ? (
          <>
            <DropdownMenuLabel className="flex items-center gap-2 font-normal text-muted-foreground">
              <LockIcon className="size-4" />
              Locked by bill {record.checkup.invoice_no}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem
          disabled={record.is_locked}
          onSelect={() => setDialog("edit")}
        >
          <PencilIcon />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={record.is_locked}
          onSelect={() => setDialog("delete")}
        >
          <Trash2Icon />
          Delete
        </DropdownMenuItem>
      </RowActions>

      {dialog === "edit" ? (
        <CorporateEmployeeDialog
          key={record.id}
          companyId={record.corporate_id}
          groups={groups}
          record={record}
          open
          onOpenChange={(open) => setDialog(open ? "edit" : null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        title={`Delete ${record.name}?`}
        description="They are taken off the company's checkup list and can't be billed. Their employee ID can't be used again for this company."
        confirmLabel="Delete"
        destructive
        pending={deleteEmployee.isPending}
        onConfirm={remove}
      />
    </>
  )
}
