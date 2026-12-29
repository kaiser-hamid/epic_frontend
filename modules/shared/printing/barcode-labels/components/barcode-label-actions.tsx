"use client"

import { EyeIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { RowActions } from "@/components/data-table/row-actions"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { errorMessage } from "@/lib/api-error"
import {
  BarcodeLabelDialog,
  BarcodeLabelViewDialog,
} from "@/modules/shared/printing/barcode-labels/components/barcode-label-dialog"
import { barcodeLabelErrorMessages } from "@/modules/shared/printing/barcode-labels/error-messages"
import { useDeleteBarcodeLabel } from "@/modules/shared/printing/barcode-labels/queries"
import type { BarcodeLabel } from "@/modules/shared/printing/barcode-labels/types"

type LabelDialog = "view" | "edit" | "delete"

/**
 * Three-dot menu of a design row: edit, and delete unless the application prints the design
 * (`sh.barcode_label.manage`); otherwise view the design code only.
 */
export function BarcodeLabelRowActions({
  record,
  canManage,
}: {
  record: BarcodeLabel
  canManage: boolean
}) {
  const [dialog, setDialog] = useState<LabelDialog | null>(null)
  const deleteLabel = useDeleteBarcodeLabel()
  const openChange = (kind: LabelDialog) => (open: boolean) =>
    setDialog(open ? kind : null)

  function remove() {
    deleteLabel.mutate(record.id, {
      onSuccess: () => {
        toast.success(`${record.name} is deleted`)
        setDialog(null)
      },
      onError: (error) =>
        toast.error(errorMessage(error, barcodeLabelErrorMessages)),
    })
  }

  return (
    <>
      <RowActions label={record.name}>
        {canManage ? (
          <DropdownMenuItem onSelect={() => setDialog("edit")}>
            <PencilIcon />
            Edit
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => setDialog("view")}>
            <EyeIcon />
            View
          </DropdownMenuItem>
        )}
        {canManage && !record.is_in_use ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setDialog("delete")}
            >
              <Trash2Icon />
              Delete
            </DropdownMenuItem>
          </>
        ) : null}
      </RowActions>

      {dialog === "edit" ? (
        <BarcodeLabelDialog
          key={record.id}
          record={record}
          open
          onOpenChange={openChange("edit")}
        />
      ) : null}
      {dialog === "view" ? (
        <BarcodeLabelViewDialog
          record={record}
          open
          onOpenChange={openChange("view")}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={openChange("delete")}
        title={`Delete ${record.name}?`}
        description="It is removed from the list and its code stays taken. Nothing prints it."
        confirmLabel="Delete"
        destructive
        pending={deleteLabel.isPending}
        onConfirm={remove}
      />
    </>
  )
}
