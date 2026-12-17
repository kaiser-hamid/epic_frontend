"use client"

import {
  DownloadIcon,
  FileSpreadsheetIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react"
import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useFilterInput } from "@/hooks/use-filter-input"
import { errorMessage } from "@/lib/api-error"
import { CorporateEmployeeRowActions } from "@/modules/shared/billing/corporate-checkups/components/corporate-employee-actions"
import { CorporateEmployeeDialog } from "@/modules/shared/billing/corporate-checkups/components/corporate-employee-dialog"
import { CorporateEmployeeImportDialog } from "@/modules/shared/billing/corporate-checkups/components/corporate-employee-import-dialog"
import { corporateCheckupErrorMessages } from "@/modules/shared/billing/corporate-checkups/error-messages"
import {
  useCheckupGroups,
  useCorporateEmployees,
  useDownloadCorporateEmployeeTemplate,
} from "@/modules/shared/billing/corporate-checkups/queries"
import {
  CheckupState,
  checkupStateLabels,
  corporateEmployeeSortableColumns,
  type CheckupCompany,
  type CheckupGroup,
  type CorporateEmployee,
} from "@/modules/shared/billing/corporate-checkups/types"
import { genderLabels } from "@/modules/shared/patient/enums"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

const helper = dataTableColumnHelper<CorporateEmployee>()

function columnsFor(groups: readonly CheckupGroup[], canManage: boolean) {
  return helper.columns([
    helper.accessor("employee_code", {
      header: "Employee ID",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("name", {
      header: "Name",
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{row.original.name}</span>
          <span className="text-xs text-muted-foreground">
            {row.original.designation}
          </span>
        </div>
      ),
    }),
    helper.accessor("phone", { header: "Phone" }),
    helper.accessor("gender", {
      header: "Gender · Age",
      cell: ({ row }) =>
        `${genderLabels[row.original.gender]} · ${row.original.age_label}`,
    }),
    helper.accessor("group", {
      header: "Exam group",
      cell: (info) => (
        <span className="flex flex-wrap items-center gap-1">
          {info.getValue().name}
          {info.getValue().is_active ? null : (
            <Badge variant="destructive">Inactive</Badge>
          )}
        </span>
      ),
    }),
    helper.accessor("checkup", {
      header: "Checkup",
      cell: (info) => {
        const checkup = info.getValue()
        return checkup ? (
          <div className="flex flex-col items-start gap-0.5">
            <Badge variant="success">Done · {checkup.invoice_no}</Badge>
            <DateTime
              value={checkup.billed_at}
              className="text-xs text-muted-foreground"
            />
          </div>
        ) : (
          <span className="text-muted-foreground">Not yet</span>
        )
      },
    }),
    helper.accessor("is_active", {
      header: "Status",
      cell: (info) =>
        info.getValue() ? (
          <Badge variant="success">Active</Badge>
        ) : (
          <Badge variant="destructive">Inactive</Badge>
        ),
    }),
    ...(canManage
      ? [
          helper.display({
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <CorporateEmployeeRowActions
                record={row.original}
                groups={groups}
              />
            ),
          }),
        ]
      : []),
  ])
}

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"
const checkupStates = [CheckupState.Done, CheckupState.Pending] as const

/** Saves the template the backend built as a file, under the name it gave. */
function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/**
 * The company's employees: who they are, their exam group, and whether they had their checkup
 * (the bill and when). Searches employee ID, name or phone; filters by group, checkup and status.
 * Managers add one at a time, or many from an Excel / CSV sheet (Download template first: its
 * Help sheet lists the active groups). A billed employee can be edited but not deleted until the bill is cancelled.
 */
export function CorporateEmployeeList({
  company,
}: {
  company: CheckupCompany
}) {
  const canManage = useCan(SharedPermission.CorporateCheckupManage)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    {
      search: parseAsString,
      group: parseAsInteger,
      checkup: parseAsStringLiteral(checkupStates),
      active: parseAsBoolean,
    },
    { history: "replace" }
  )
  const [dialog, setDialog] = useState<"add" | "import" | null>(null)
  const groupsQuery = useCheckupGroups(company.id)
  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data])
  const hasActiveGroup = groups.some((group) => group.is_active)
  const columns = useMemo(
    () => columnsFor(groups, canManage),
    [groups, canManage]
  )
  const template = useDownloadCorporateEmployeeTemplate()

  const searchInputProps = useFilterInput(filters.search, (search) => {
    setFilters({ search })
    resetPage()
  })

  const query = useCorporateEmployees(company.id, {
    filter: {
      search: filters.search,
      group: filters.group,
      checkup: filters.checkup,
      is_active: filters.active,
    },
    sort,
    page,
    per_page: perPage,
  })

  const statusValue =
    filters.active === null ? ALL : filters.active ? ACTIVE : INACTIVE

  function downloadTemplate() {
    template.mutate(company.id, {
      onSuccess: (blob) => saveFile(blob, `${company.code}-employees.xlsx`),
      onError: (error) =>
        toast.error(errorMessage(error, corporateCheckupErrorMessages)),
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="w-64">
          <FieldLabel htmlFor="filter_search">Search</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              id="filter_search"
              placeholder="Employee ID, name or phone"
              {...searchInputProps}
            />
          </InputGroup>
        </Field>
        <Field className="w-48">
          <FieldLabel htmlFor="filter_group">Exam group</FieldLabel>
          <Select
            value={filters.group === null ? ALL : String(filters.group)}
            onValueChange={(value) => {
              setFilters({ group: value === ALL ? null : Number(value) })
              resetPage()
            }}
          >
            <SelectTrigger id="filter_group">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All groups</SelectItem>
              {groups.map((group) => (
                <SelectItem key={group.id} value={String(group.id)}>
                  {group.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="w-40">
          <FieldLabel htmlFor="filter_checkup">Checkup</FieldLabel>
          <Select
            value={filters.checkup ?? ALL}
            onValueChange={(value) => {
              setFilters({
                checkup: value === ALL ? null : (value as CheckupState),
              })
              resetPage()
            }}
          >
            <SelectTrigger id="filter_checkup">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All</SelectItem>
              {checkupStates.map((state) => (
                <SelectItem key={state} value={state}>
                  {checkupStateLabels[state]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="w-36">
          <FieldLabel htmlFor="filter_status">Status</FieldLabel>
          <Select
            value={statusValue}
            onValueChange={(value) => {
              setFilters({ active: value === ALL ? null : value === ACTIVE })
              resetPage()
            }}
          >
            <SelectTrigger id="filter_status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              <SelectItem value={ACTIVE}>Active</SelectItem>
              <SelectItem value={INACTIVE}>Inactive</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        {canManage ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              disabled={template.isPending}
              onClick={downloadTemplate}
            >
              {template.isPending ? (
                <Spinner />
              ) : (
                <DownloadIcon data-icon="inline-start" />
              )}
              Download template
            </Button>
            <Button
              variant="outline"
              disabled={!hasActiveGroup}
              onClick={() => setDialog("import")}
            >
              <FileSpreadsheetIcon data-icon="inline-start" />
              Import Excel
            </Button>
            <Button disabled={!hasActiveGroup} onClick={() => setDialog("add")}>
              <PlusIcon data-icon="inline-start" />
              Add employee
            </Button>
          </div>
        ) : null}
      </div>
      {canManage && groupsQuery.isSuccess && !hasActiveGroup ? (
        <p className="text-sm text-muted-foreground">
          Add an active exam group first: every employee is assigned one.
        </p>
      ) : null}

      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        sort={sort}
        onSortChange={setSort}
        sortableColumns={corporateEmployeeSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No employees found"
      />

      {dialog === "add" ? (
        <CorporateEmployeeDialog
          companyId={company.id}
          groups={groups}
          record={null}
          open
          onOpenChange={(open) => setDialog(open ? "add" : null)}
        />
      ) : null}
      {dialog === "import" ? (
        <CorporateEmployeeImportDialog
          company={company}
          open
          onOpenChange={(open) => setDialog(open ? "import" : null)}
          onDownloadTemplate={downloadTemplate}
          downloadingTemplate={template.isPending}
        />
      ) : null}
    </div>
  )
}
