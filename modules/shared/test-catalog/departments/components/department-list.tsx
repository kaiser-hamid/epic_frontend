"use client"

import { PlusIcon, SearchIcon } from "lucide-react"
import { parseAsBoolean, parseAsString, useQueryStates } from "nuqs"
import { useEffect, useMemo, useState } from "react"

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
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import { DepartmentRowActions } from "@/modules/shared/test-catalog/departments/components/department-actions"
import { DepartmentDialog } from "@/modules/shared/test-catalog/departments/components/department-dialog"
import { useDepartments } from "@/modules/shared/test-catalog/departments/queries"
import {
  departmentSortableColumns,
  type Department,
} from "@/modules/shared/test-catalog/departments/types"
import {
  departmentKindLabels,
  TestType,
  testTypeLabels,
} from "@/modules/shared/test-catalog/enums"

const helper = dataTableColumnHelper<Department>()

function columnsFor(canUpdate: boolean) {
  return helper.columns([
    helper.accessor("code", {
      header: "Code",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("numbering_code", { header: "Numbering code" }),
    helper.accessor("name", { header: "Name" }),
    helper.accessor("test_type", {
      header: "Test type",
      cell: (info) => testTypeLabels[info.getValue()],
    }),
    helper.accessor("kind", {
      header: "Kind",
      cell: (info) => departmentKindLabels[info.getValue()],
    }),
    helper.accessor("test_items_count", {
      header: "Exams",
      cell: (info) => info.getValue() ?? 0,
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
    ...(canUpdate
      ? [
          helper.display({
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <DepartmentRowActions department={row.original} />
            ),
          }),
        ]
      : []),
  ])
}

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"

const testTypeValues = Object.values(TestType) as string[]

/**
 * Diagnostic System > Configuration > Departments: searches code or name, filters by test type
 * and status, and lets permitted users add and edit departments in a dialog.
 */
export function DepartmentList() {
  const canCreate = useCan(SharedPermission.DepartmentCreate)
  const canUpdate = useCan(SharedPermission.DepartmentUpdate)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    {
      search: parseAsString,
      active: parseAsBoolean,
      test_type: parseAsString,
    },
    { history: "replace" }
  )
  const columns = useMemo(() => columnsFor(canUpdate), [canUpdate])
  const [adding, setAdding] = useState(false)

  const [searchInput, setSearchInput] = useState(filters.search ?? "")
  const debouncedSearch = useDebouncedValue(searchInput)

  useEffect(() => {
    const search = debouncedSearch.trim() || null
    if (search !== filters.search) {
      setFilters({ search })
      resetPage()
    }
  }, [debouncedSearch, filters.search, setFilters, resetPage])

  const testType =
    filters.test_type && testTypeValues.includes(filters.test_type)
      ? (filters.test_type as TestType)
      : null

  const query = useDepartments({
    filter: {
      search: filters.search,
      is_active: filters.active,
      test_type: testType,
    },
    sort,
    page,
    per_page: perPage,
  })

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
              placeholder="Code or name"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </InputGroup>
        </Field>
        <Field className="w-48">
          <FieldLabel htmlFor="filter_test_type">Test type</FieldLabel>
          <Select
            value={testType ?? ALL}
            onValueChange={(value) => {
              setFilters({ test_type: value === ALL ? null : value })
              resetPage()
            }}
          >
            <SelectTrigger id="filter_test_type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All test types</SelectItem>
              {Object.entries(testTypeLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
        {canCreate ? (
          <Button className="ml-auto" onClick={() => setAdding(true)}>
            <PlusIcon data-icon="inline-start" />
            Add department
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
        sortableColumns={departmentSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No departments found"
      />

      {adding ? (
        <DepartmentDialog department={null} open onOpenChange={setAdding} />
      ) : null}
    </div>
  )
}
