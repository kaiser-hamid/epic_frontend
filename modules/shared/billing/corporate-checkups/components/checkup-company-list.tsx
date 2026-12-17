"use client"

import { PlusIcon, SearchIcon } from "lucide-react"
import { parseAsBoolean, parseAsString, useQueryStates } from "nuqs"
import { useMemo, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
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
import { useFilterInput } from "@/hooks/use-filter-input"
import { CheckupCompanyRowActions } from "@/modules/shared/billing/corporate-checkups/components/checkup-company-actions"
import { CheckupCompanyDialog } from "@/modules/shared/billing/corporate-checkups/components/checkup-company-dialog"
import { CheckupCompanyViewDialog } from "@/modules/shared/billing/corporate-checkups/components/checkup-company-view-dialog"
import { useCheckupCompanies } from "@/modules/shared/billing/corporate-checkups/queries"
import {
  checkupCompanySortableColumns,
  type CheckupCompany,
} from "@/modules/shared/billing/corporate-checkups/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

const helper = dataTableColumnHelper<CheckupCompany>()

type CompanyPopup = { kind: "view" | "edit"; record: CheckupCompany }

function columnsFor(canManage: boolean, open: (popup: CompanyPopup) => void) {
  return helper.columns([
    helper.accessor("code", {
      header: "Code",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("name", {
      header: "Company",
      cell: ({ row }) => (
        <button
          type="button"
          className="text-left font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
          onClick={() => open({ kind: "view", record: row.original })}
        >
          {row.original.name}
        </button>
      ),
    }),
    helper.accessor("scope", {
      header: "Engaged for",
      cell: (info) => info.getValue().label,
    }),
    helper.accessor("groups_count", {
      header: "Exam groups",
      cell: (info) => info.getValue() ?? 0,
    }),
    helper.accessor("employees_count", {
      header: "Employees",
      cell: (info) => info.getValue() ?? 0,
    }),
    helper.accessor("checked_up_count", {
      header: "Checkups done",
      cell: ({ row }) =>
        `${row.original.checked_up_count ?? 0} of ${row.original.employees_count ?? 0}`,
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
    helper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <CheckupCompanyRowActions
          record={row.original}
          canManage={canManage}
          onView={() => open({ kind: "view", record: row.original })}
          onEdit={() => open({ kind: "edit", record: row.original })}
        />
      ),
    }),
  ])
}

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"

/**
 * Marketing > Corporate Checkups: the corporates engaged for the pre-health checkup, with how
 * many exam groups and employees each has and how many of them had their checkup. A company's
 * name opens its details in a popup; its row menu also opens its Employees and Exam Groups pages,
 * and lets managers edit (popup) and activate / deactivate it. Managers add a company from here.
 */
export function CheckupCompanyList() {
  const canManage = useCan(SharedPermission.CorporateCheckupManage)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    { search: parseAsString, active: parseAsBoolean },
    { history: "replace" }
  )
  const [adding, setAdding] = useState(false)
  const [popup, setPopup] = useState<CompanyPopup | null>(null)
  const columns = useMemo(() => columnsFor(canManage, setPopup), [canManage])

  const searchInputProps = useFilterInput(filters.search, (search) => {
    setFilters({ search })
    resetPage()
  })

  const query = useCheckupCompanies({
    filter: { search: filters.search, is_active: filters.active },
    sort,
    page,
    per_page: perPage,
  })

  // The popup shows the company as the list has it now (refetched after an edit).
  const popupRecord = popup
    ? (query.data?.data.find((row) => row.id === popup.record.id) ??
      popup.record)
    : null

  const statusValue =
    filters.active === null ? ALL : filters.active ? ACTIVE : INACTIVE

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
              placeholder="Code, name or phone"
              {...searchInputProps}
            />
          </InputGroup>
        </Field>
        <Field className="w-40">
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
          <Button className="ml-auto" onClick={() => setAdding(true)}>
            <PlusIcon data-icon="inline-start" />
            New company
          </Button>
        ) : null}
      </div>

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
        sortableColumns={checkupCompanySortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No companies found"
      />

      {adding ? (
        <CheckupCompanyDialog record={null} open onOpenChange={setAdding} />
      ) : null}
      {popup?.kind === "view" && popupRecord ? (
        <CheckupCompanyViewDialog
          record={popupRecord}
          open
          onOpenChange={(open) => setPopup(open ? popup : null)}
          onEdit={
            canManage
              ? () => setPopup({ kind: "edit", record: popupRecord })
              : undefined
          }
        />
      ) : null}
      {popup?.kind === "edit" && popupRecord ? (
        <CheckupCompanyDialog
          key={popupRecord.id}
          record={popupRecord}
          open
          onOpenChange={(open) => setPopup(open ? popup : null)}
        />
      ) : null}
    </div>
  )
}
