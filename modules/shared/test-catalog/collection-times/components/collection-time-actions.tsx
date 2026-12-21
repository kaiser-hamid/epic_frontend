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
import { CollectionTimeDialog } from "@/modules/shared/test-catalog/collection-times/components/collection-time-dialog"
import { useUpdateCollectionTime } from "@/modules/shared/test-catalog/collection-times/queries"
import { collectionTimeValues } from "@/modules/shared/test-catalog/collection-times/schemas"
import type { CollectionTime } from "@/modules/shared/test-catalog/collection-times/types"

type DialogKind = "edit" | "status"

/** Three-dot menu of a collection time row (`sh.test_item.update` only): edit, activate / deactivate. */
export function CollectionTimeRowActions({
  collectionTime,
}: {
  collectionTime: CollectionTime
}) {
  const [dialog, setDialog] = useState<DialogKind | null>(null)
  const updateCollectionTime = useUpdateCollectionTime()
  const openChange = (kind: DialogKind) => (open: boolean) =>
    setDialog(open ? kind : null)

  function toggleStatus() {
    updateCollectionTime.mutate(
      {
        id: collectionTime.id,
        values: {
          ...collectionTimeValues(collectionTime),
          is_active: !collectionTime.is_active,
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
      <RowActions label={collectionTime.name}>
        <DropdownMenuItem onSelect={() => setDialog("edit")}>
          <PencilIcon />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant={collectionTime.is_active ? "destructive" : "default"}
          onSelect={() => setDialog("status")}
        >
          {collectionTime.is_active ? <CircleOffIcon /> : <CircleCheckIcon />}
          {collectionTime.is_active ? "Deactivate" : "Activate"}
        </DropdownMenuItem>
      </RowActions>

      {dialog === "edit" ? (
        <CollectionTimeDialog
          key={collectionTime.id}
          collectionTime={collectionTime}
          open
          onOpenChange={openChange("edit")}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "status"}
        onOpenChange={openChange("status")}
        title={
          collectionTime.is_active
            ? `Deactivate ${collectionTime.name}?`
            : `Activate ${collectionTime.name}?`
        }
        description={
          collectionTime.is_active
            ? "It can no longer be picked for an exam or sample collection. Those that have it keep it."
            : "It can be picked for exams again."
        }
        confirmLabel={collectionTime.is_active ? "Deactivate" : "Activate"}
        destructive={collectionTime.is_active}
        pending={updateCollectionTime.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
