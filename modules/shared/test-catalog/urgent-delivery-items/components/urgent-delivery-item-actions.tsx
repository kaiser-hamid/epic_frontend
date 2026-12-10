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
import { UrgentDeliveryItemDialog } from "@/modules/shared/test-catalog/urgent-delivery-items/components/urgent-delivery-item-dialog"
import { urgentDeliveryItemErrorMessages } from "@/modules/shared/test-catalog/urgent-delivery-items/error-messages"
import { useUpdateUrgentDeliveryItem } from "@/modules/shared/test-catalog/urgent-delivery-items/queries"
import { urgentDeliveryItemValues } from "@/modules/shared/test-catalog/urgent-delivery-items/schemas"
import type { UrgentDeliveryItemRecord } from "@/modules/shared/test-catalog/urgent-delivery-items/types"

type ItemDialog = "edit" | "status"

/** Three-dot menu of an urgent delivery row (`sh.test_item.update` only): edit, activate / deactivate. */
export function UrgentDeliveryItemRowActions({
  record,
}: {
  record: UrgentDeliveryItemRecord
}) {
  const [dialog, setDialog] = useState<ItemDialog | null>(null)
  const updateItem = useUpdateUrgentDeliveryItem()
  const openChange = (kind: ItemDialog) => (open: boolean) =>
    setDialog(open ? kind : null)

  function toggleStatus() {
    updateItem.mutate(
      {
        id: record.id,
        values: {
          ...urgentDeliveryItemValues(record),
          is_active: !record.is_active,
        },
      },
      {
        onSuccess: (saved) => {
          toast.success(
            saved.is_active
              ? `${saved.code} can be billed again`
              : `${saved.code} is deactivated`
          )
          setDialog(null)
        },
        onError: (error) =>
          toast.error(errorMessage(error, urgentDeliveryItemErrorMessages)),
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
        <UrgentDeliveryItemDialog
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
            ? `Deactivate ${record.code}?`
            : `Activate ${record.code}?`
        }
        description={
          record.is_active
            ? "It can no longer be put on a bill. Bills already saved keep it."
            : "It can be put on bills again."
        }
        confirmLabel={record.is_active ? "Deactivate" : "Activate"}
        destructive={record.is_active}
        pending={updateItem.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
