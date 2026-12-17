"use client"

import { DownloadIcon, TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { ErrorCode, errorMessage, hasErrorCode } from "@/lib/api-error"
import { corporateCheckupErrorMessages } from "@/modules/shared/billing/corporate-checkups/error-messages"
import { useImportCorporateEmployees } from "@/modules/shared/billing/corporate-checkups/queries"
import type { CheckupCompany } from "@/modules/shared/billing/corporate-checkups/types"

/**
 * The import's validation errors as lines to show: the file's own first, then each row's in row
 * order (the backend words them "Row 5: …").
 */
function importProblems(errors: Record<string, string[]>): string[] {
  const rowNumber = (key: string) => Number(key.split(".")[1] ?? 0)
  const keys = Object.keys(errors).sort((a, b) => {
    const aIsRow = a.startsWith("rows.")
    const bIsRow = b.startsWith("rows.")
    if (aIsRow !== bIsRow) {
      return aIsRow ? 1 : -1
    }
    return rowNumber(a) - rowNumber(b)
  })
  return keys.flatMap((key) => errors[key] ?? [])
}

/**
 * Import employees from an Excel (.xlsx) or CSV sheet in the template's columns (Employee ID,
 * Name, Phone, Gender, Age or Date of Birth, Designation, Exam Group by name, then the optional
 * Blood Group and NID). All or none: one bad row keeps the whole sheet out, and every problem is
 * listed here by row, to fix in the sheet and import again. Only new employees are added; an
 * employee ID already on the list is a problem.
 */
export function CorporateEmployeeImportDialog({
  company,
  open,
  onOpenChange,
  onDownloadTemplate,
  downloadingTemplate,
}: {
  company: CheckupCompany
  open: boolean
  onOpenChange: (open: boolean) => void
  onDownloadTemplate: () => void
  downloadingTemplate: boolean
}) {
  const importEmployees = useImportCorporateEmployees()
  const [file, setFile] = useState<File | null>(null)
  const [problems, setProblems] = useState<string[]>([])

  function upload() {
    if (!file) {
      return
    }
    setProblems([])
    importEmployees.mutate(
      { companyId: company.id, file },
      {
        onSuccess: ({ imported }) => {
          toast.success(
            `Imported ${imported} ${imported === 1 ? "employee" : "employees"}`
          )
          onOpenChange(false)
        },
        onError: (error) => {
          if (hasErrorCode(error, ErrorCode.ValidationFailed)) {
            setProblems(importProblems(error.errors))
            return
          }
          toast.error(errorMessage(error, corporateCheckupErrorMessages))
        },
      }
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!importEmployees.isPending) {
          onOpenChange(next)
        }
      }}
    >
      <DialogContent
        className="sm:max-w-xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Import employees</DialogTitle>
          <DialogDescription>
            Fill the template and upload it here. All rows are added together:
            if any row has a problem, none are, and the problems are listed
            below.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Button
            type="button"
            variant="outline"
            className="self-start"
            disabled={downloadingTemplate}
            onClick={onDownloadTemplate}
          >
            {downloadingTemplate ? (
              <Spinner />
            ) : (
              <DownloadIcon data-icon="inline-start" />
            )}
            Download template
          </Button>
          <Field data-invalid={problems.length > 0}>
            <FieldLabel htmlFor="employee_import_file">
              Excel or CSV file
            </FieldLabel>
            <Input
              id="employee_import_file"
              type="file"
              accept=".xlsx,.csv"
              disabled={importEmployees.isPending}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null)
                setProblems([])
              }}
            />
          </Field>

          {problems.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
              <p className="flex items-center gap-2 text-sm font-medium text-destructive">
                <TriangleAlertIcon className="size-4 shrink-0" />
                Nothing was imported. Fix these in the sheet, then upload it
                again.
              </p>
              <ul className="max-h-60 list-disc overflow-y-auto pl-6 text-sm">
                {problems.map((problem, index) => (
                  <li key={index}>{problem}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={importEmployees.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!file || importEmployees.isPending}
            onClick={upload}
          >
            {importEmployees.isPending ? <Spinner /> : null}
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
