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
import { SampleTypeDialog } from "@/modules/shared/test-catalog/sample-types/components/sample-type-dialog"
import { useUpdateSampleType } from "@/modules/shared/test-catalog/sample-types/queries"
import { sampleTypeValues } from "@/modules/shared/test-catalog/sample-types/schemas"
import type { SampleType } from "@/modules/shared/test-catalog/sample-types/types"

type DialogKind = "edit" | "status"

/** Three-dot menu of a sample type row (`sh.test_item.update` only): edit, activate / deactivate. */
export function SampleTypeRowActions({
  sampleType,
}: {
  sampleType: SampleType
}) {
  const [dialog, setDialog] = useState<DialogKind | null>(null)
  const updateSampleType = useUpdateSampleType()
  const openChange = (kind: DialogKind) => (open: boolean) =>
    setDialog(open ? kind : null)

  function toggleStatus() {
    updateSampleType.mutate(
      {
        id: sampleType.id,
        values: {
          ...sampleTypeValues(sampleType),
          is_active: !sampleType.is_active,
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
      <RowActions label={sampleType.code}>
        <DropdownMenuItem onSelect={() => setDialog("edit")}>
          <PencilIcon />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant={sampleType.is_active ? "destructive" : "default"}
          onSelect={() => setDialog("status")}
        >
          {sampleType.is_active ? <CircleOffIcon /> : <CircleCheckIcon />}
          {sampleType.is_active ? "Deactivate" : "Activate"}
        </DropdownMenuItem>
      </RowActions>

      {dialog === "edit" ? (
        <SampleTypeDialog
          key={sampleType.id}
          sampleType={sampleType}
          open
          onOpenChange={openChange("edit")}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "status"}
        onOpenChange={openChange("status")}
        title={
          sampleType.is_active
            ? `Deactivate ${sampleType.name}?`
            : `Activate ${sampleType.name}?`
        }
        description={
          sampleType.is_active
            ? "It can no longer be picked for an exam. Exams that have it keep it."
            : "It can be picked for exams again."
        }
        confirmLabel={sampleType.is_active ? "Deactivate" : "Activate"}
        destructive={sampleType.is_active}
        pending={updateSampleType.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
