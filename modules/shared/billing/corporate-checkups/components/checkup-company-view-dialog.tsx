"use client"

import { LayersIcon, PencilIcon, UsersIcon } from "lucide-react"
import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  checkupCompanyEmployeesHref,
  checkupCompanyGroupsHref,
} from "@/modules/shared/billing/corporate-checkups/routes"
import type { CheckupCompany } from "@/modules/shared/billing/corporate-checkups/types"

function Detail({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  )
}

/**
 * A company's details, opened from its row on Marketing > Corporate Checkups: who it is, what it
 * is engaged for, and how many exam groups, employees and checkups done it has. Links to its
 * Employees and Exam Groups pages; `onEdit` (managers only) swaps this popup for the edit one.
 */
export function CheckupCompanyViewDialog({
  record,
  open,
  onOpenChange,
  onEdit,
}: {
  record: CheckupCompany
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit?: () => void
}) {
  const employees = record.employees_count ?? 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{record.name}</DialogTitle>
          <DialogDescription>
            {record.code} · {record.scope.label}
          </DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <Detail label="Address">{record.address ?? "—"}</Detail>
          <Detail label="Phone">{record.phone ?? "—"}</Detail>
          <Detail label="Status">
            {record.is_active ? (
              <Badge variant="success">Active</Badge>
            ) : (
              <Badge variant="destructive">Inactive</Badge>
            )}
          </Detail>
          <Detail label="Exam groups">{record.groups_count ?? 0}</Detail>
          <Detail label="Employees">{employees}</Detail>
          <Detail label="Checkups done">
            {record.checked_up_count ?? 0} of {employees}
          </Detail>
        </dl>

        <DialogFooter className="sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href={checkupCompanyEmployeesHref(record.id)}>
                <UsersIcon data-icon="inline-start" />
                Employees
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={checkupCompanyGroupsHref(record.id)}>
                <LayersIcon data-icon="inline-start" />
                Exam Groups
              </Link>
            </Button>
          </div>
          {onEdit ? (
            <Button onClick={onEdit}>
              <PencilIcon data-icon="inline-start" />
              Edit
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
