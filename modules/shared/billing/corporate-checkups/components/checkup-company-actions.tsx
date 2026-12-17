"use client"

import {
  CircleCheckIcon,
  CircleOffIcon,
  EyeIcon,
  LayersIcon,
  PencilIcon,
  UsersIcon,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { RowActions } from "@/components/data-table/row-actions"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { errorMessage } from "@/lib/api-error"
import { corporateCheckupErrorMessages } from "@/modules/shared/billing/corporate-checkups/error-messages"
import { useUpdateCheckupCompany } from "@/modules/shared/billing/corporate-checkups/queries"
import {
  checkupCompanyEmployeesHref,
  checkupCompanyGroupsHref,
} from "@/modules/shared/billing/corporate-checkups/routes"
import { checkupCompanyValues } from "@/modules/shared/billing/corporate-checkups/schemas"
import type { CheckupCompany } from "@/modules/shared/billing/corporate-checkups/types"

/**
 * Three-dot menu of a company row: Edit (managers) and View open their popups on the list
 * (`onEdit`, `onView`); Employees and Exam Groups open their pages; Activate / Deactivate
 * (managers) asks first. A deactivated company is no longer offered on Corp. Pre-health Entry;
 * bills already saved keep it.
 */
export function CheckupCompanyRowActions({
  record,
  canManage,
  onView,
  onEdit,
}: {
  record: CheckupCompany
  canManage: boolean
  onView: () => void
  onEdit: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const updateCompany = useUpdateCheckupCompany()

  function toggleStatus() {
    updateCompany.mutate(
      {
        id: record.id,
        values: {
          ...checkupCompanyValues(record),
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
        onError: (error) =>
          toast.error(errorMessage(error, corporateCheckupErrorMessages)),
      }
    )
  }

  return (
    <>
      <RowActions label={record.code}>
        {canManage ? (
          <DropdownMenuItem onSelect={onEdit}>
            <PencilIcon />
            Edit
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={onView}>
          <EyeIcon />
          View
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={checkupCompanyEmployeesHref(record.id)}>
            <UsersIcon />
            Employees
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={checkupCompanyGroupsHref(record.id)}>
            <LayersIcon />
            Exam Groups
          </Link>
        </DropdownMenuItem>
        {canManage ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant={record.is_active ? "destructive" : "default"}
              onSelect={() => setConfirming(true)}
            >
              {record.is_active ? <CircleOffIcon /> : <CircleCheckIcon />}
              {record.is_active ? "Deactivate" : "Activate"}
            </DropdownMenuItem>
          </>
        ) : null}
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
            ? "Its employees can no longer be billed on Corp. Pre-health Entry. Bills already saved keep it."
            : "Its employees can be billed again."
        }
        confirmLabel={record.is_active ? "Deactivate" : "Activate"}
        destructive={record.is_active}
        pending={updateCompany.isPending}
        onConfirm={toggleStatus}
      />
    </>
  )
}
