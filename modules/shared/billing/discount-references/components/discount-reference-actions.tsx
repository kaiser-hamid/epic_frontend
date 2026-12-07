"use client"

import {
  CircleCheckIcon,
  CircleOffIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { RowActions } from "@/components/data-table/row-actions"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { errorMessage } from "@/lib/api-error"
import { DiscountReferenceDialog } from "@/modules/shared/billing/discount-references/components/discount-reference-dialog"
import { discountReferenceErrorMessages } from "@/modules/shared/billing/discount-references/error-messages"
import type { MarketingList } from "@/modules/shared/billing/discount-references/lists"
import {
  useDeleteDiscountReference,
  useUpdateDiscountReference,
} from "@/modules/shared/billing/discount-references/queries"
import { discountReferenceValues } from "@/modules/shared/billing/discount-references/schemas"
import type { DiscountReferenceRecord } from "@/modules/shared/billing/discount-references/types"

type ReferenceDialog = "edit" | "status" | "delete"

/**
 * Three-dot menu of a Marketing > Discount Beneficiaries row (`sh.discount_reference.manage` only): edit,
 * activate / deactivate, and delete while no bill names the entry (`is_used`).
 */
export function DiscountReferenceRowActions({
  list,
  record,
}: {
  list: MarketingList
  record: DiscountReferenceRecord
}) {
  const [dialog, setDialog] = useState<ReferenceDialog | null>(null)
  const updateReference = useUpdateDiscountReference()
  const deleteReference = useDeleteDiscountReference()
  const openChange = (kind: ReferenceDialog) => (open: boolean) =>
    setDialog(open ? kind : null)

  function toggleStatus() {
    updateReference.mutate(
      {
        list,
        id: record.id,
        values: {
          ...discountReferenceValues(record),
          is_active: !record.is_active,
        },
      },
      {
        onSuccess: (saved) => {
          toast.success(
            saved.is_active
              ? `${saved.name} can be picked on bills again`
              : `${saved.name} is deactivated`
          )
          setDialog(null)
        },
        onError: (error) =>
          toast.error(errorMessage(error, discountReferenceErrorMessages)),
      }
    )
  }

  function remove() {
    deleteReference.mutate(
      { list, id: record.id },
      {
        onSuccess: () => {
          toast.success(`${record.name} is deleted`)
          setDialog(null)
        },
        onError: (error) =>
          toast.error(errorMessage(error, discountReferenceErrorMessages)),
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
        {record.is_used ? null : (
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setDialog("delete")}
          >
            <Trash2Icon />
            Delete
          </DropdownMenuItem>
        )}
      </RowActions>

      {dialog === "edit" ? (
        <DiscountReferenceDialog
          key={record.id}
          list={list}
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
            ? "It can no longer be picked on a bill. Bills already saved keep it."
            : "It can be picked on bills again."
        }
        confirmLabel={record.is_active ? "Deactivate" : "Activate"}
        destructive={record.is_active}
        pending={updateReference.isPending}
        onConfirm={toggleStatus}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={openChange("delete")}
        title={`Delete ${record.name}?`}
        description="It is removed from the list and its code stays taken. No bill names it yet."
        confirmLabel="Delete"
        destructive
        pending={deleteReference.isPending}
        onConfirm={remove}
      />
    </>
  )
}
