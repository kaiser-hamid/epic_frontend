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
import { ConsumableDialog } from "@/modules/shared/test-catalog/consumables/components/consumable-dialog"
import { consumableErrorMessages } from "@/modules/shared/test-catalog/consumables/error-messages"
import { useUpdateConsumable } from "@/modules/shared/test-catalog/consumables/queries"
import { consumableValues } from "@/modules/shared/test-catalog/consumables/schemas"
import type { ConsumableRecord } from "@/modules/shared/test-catalog/consumables/types"

type ItemDialog = "edit" | "status"

/** Three-dot menu of a consumable row (`sh.test_item.update` only): edit, activate / deactivate. */
export function ConsumableRowActions({ record }: { record: ConsumableRecord }) {
  const [dialog, setDialog] = useState<ItemDialog | null>(null)
  const updateConsumable = useUpdateConsumable()
  const openChange = (kind: ItemDialog) => (open: boolean) =>
    setDialog(open ? kind : null)

  function toggleStatus() {
    updateConsumable.mutate(
      {
        id: record.id,
        values: {
          ...consumableValues(record),
          is_active: !record.is_active,
        },
      },
      {
        onSuccess: (saved) => {
          toast.success(
            saved.is_active
              ? `${saved.name} can be added to bills again`
              : `${saved.name} is deactivated`
          )
          setDialog(null)
        },
        onError: (error) =>
          toast.error(errorMessage(error, consumableErrorMessages)),
      }
    )
  }

  return (
    <>
      <RowActions label={record.code}>
        <DropdownMenuItem onSelect={() => setDialog("edit")}>
          <PencilIcon />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant={record.is_active ? "destructive" : "default"}
          onSelect={() => setDialog("status")}
        >
          {record.is_active ? <CircleOffIcon /> : <CircleCheckIcon />}
          {record.is_active ? "Deactivate" : "Activate"}
        </DropdownMenuItem>
      </RowActions>

      {dialog === "edit" ? (
        <ConsumableDialog
          key={record.id}
          record={record}
          open
          onOpenChange={openChange("edit")}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "status"}
        onOpenChange={openChange("status")}
        title={
          record.is_active
            ? `Deactivate ${record.name}?`
            : `Activate ${record.name}?`
        }
        description={
          record.is_active
            ? "Add Vacuette no longer puts it on bills, and a container is no longer offered for exams. Bills already saved keep it."
            : "Add Vacuette can put it on bills again."
        }
        confirmLabel={record.is_active ? "Deactivate" : "Activate"}
        destructive={record.is_active}
        pending={updateConsumable.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
