"use client"

import { CircleCheckIcon, CircleOffIcon, PencilIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { RowActions } from "@/components/data-table/row-actions"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { errorMessage, isApiError } from "@/lib/api-error"
import { healthPackageListHref } from "@/modules/shared/billing/health-packages/components/health-package-form"
import { healthPackageErrorMessages } from "@/modules/shared/billing/health-packages/error-messages"
import { useUpdateHealthPackage } from "@/modules/shared/billing/health-packages/queries"
import { healthPackageValues } from "@/modules/shared/billing/health-packages/schemas"
import type { HealthPackage } from "@/modules/shared/billing/health-packages/types"

/**
 * The first message of a refused save (activating a package the catalog has moved away from:
 * price above today's total, an inactive item, needles and tubes no longer matching).
 */
function failureText(error: unknown): string {
  if (isApiError(error) && error.isValidation) {
    const first = Object.values(error.errors)[0]?.[0]
    if (first) {
      return `${first} Edit the package to fix it.`
    }
  }
  return errorMessage(error, healthPackageErrorMessages)
}

/** Three-dot menu of a package row (`sh.health_package.manage` only): edit, activate / deactivate. */
export function HealthPackageRowActions({ record }: { record: HealthPackage }) {
  const [confirming, setConfirming] = useState(false)
  const updateHealthPackage = useUpdateHealthPackage()

  function toggleStatus() {
    updateHealthPackage.mutate(
      {
        id: record.id,
        values: {
          ...healthPackageValues(record),
          is_active: !record.is_active,
        },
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
        onError: (error) => {
          toast.error(failureText(error))
          setConfirming(false)
        },
      }
    )
  }

  return (
    <>
      <RowActions label={record.name}>
        <DropdownMenuItem asChild>
          <Link href={`${healthPackageListHref}/${record.id}/edit`}>
            <PencilIcon />
            Edit
          </Link>
        </DropdownMenuItem>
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
            ? "It is no longer offered on bills. Bills already saved keep it."
            : "It is offered on bills again."
        }
        confirmLabel={record.is_active ? "Deactivate" : "Activate"}
        destructive={record.is_active}
        pending={updateHealthPackage.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
