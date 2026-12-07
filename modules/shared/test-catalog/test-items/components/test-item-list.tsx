"use client"

import { SearchIcon } from "lucide-react"
import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  useQueryStates,
} from "nuqs"
import { useEffect, useMemo, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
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
import {
  TestItemKind,
  testItemKindLabels,
  TestType,
  testTypeLabels,
} from "@/modules/shared/test-catalog/enums"
import { TestItemRowActions } from "@/modules/shared/test-catalog/test-items/components/test-item-actions"
import {
  useTestItemDepartmentOptions,
  useTestItems,
} from "@/modules/shared/test-catalog/test-items/queries"
import {
  testItemSortableColumns,
  type TestItemRecord,
} from "@/modules/shared/test-catalog/test-items/types"

const helper = dataTableColumnHelper<TestItemRecord>()

function columnsFor(canUpdate: boolean) {
  return helper.columns([
    helper.accessor("code", {
      header: "Code",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("name", { header: "Name" }),
    helper.accessor("department_name", { header: "Department" }),
    helper.accessor("test_type", {
      header: "Test type",
      cell: (info) => testTypeLabels[info.getValue()],
    }),
    helper.accessor("kind", {
      header: "Kind",
      cell: (info) => testItemKindLabels[info.getValue()],
    }),
    helper.accessor("rate", {
      header: "Rate",
      cell: (info) => <Money paisa={info.getValue()} />,
    }),
    helper.accessor("normal_delivery_hours", {
      header: "Delivery",
      cell: (info) => {
        const hours = info.getValue()
        return hours === null ? "—" : `${hours} h`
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
    ...(canUpdate
      ? [
          helper.display({
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => <TestItemRowActions record={row.original} />,
          }),
        ]
      : []),
  ])
}

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"

const testTypeValues = Object.values(TestType) as string[]
const kindValues = Object.values(TestItemKind) as string[]

function FilterSelect({
  id,
  label,
  value,
  allLabel,
  options,
  onChange,
  className = "w-44",
}: {
  id: string
  label: string
  value: string | null
  allLabel: string
  options: Record<string, string>
  onChange: (value: string | null) => void
  className?: string
}) {
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value ?? ALL}
        onValueChange={(next) => onChange(next === ALL ? null : next)}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{allLabel}</SelectItem>
          {Object.entries(options).map(([optionValue, optionLabel]) => (
            <SelectItem key={optionValue} value={optionValue}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

/**
 * Diagnostic System > Configuration > Exams: every test item of the catalog (exams, consumables,
 * urgent delivery items, services). Searches code, name or short name and filters by department,
 * test type, kind and status. Permitted users edit and activate / deactivate items from the row
 * menu.
 */
export function TestItemList() {
  const canUpdate = useCan(SharedPermission.TestItemUpdate)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    {
      search: parseAsString,
      department: parseAsInteger,
      test_type: parseAsString,
      kind: parseAsString,
      active: parseAsBoolean,
    },
    { history: "replace" }
  )
  const columns = useMemo(() => columnsFor(canUpdate), [canUpdate])
  const departments = useTestItemDepartmentOptions()
  const departmentLabels = useMemo(
    () =>
      Object.fromEntries(
        (departments.data ?? []).map((department) => [
          String(department.id),
          department.name,
        ])
      ),
    [departments.data]
  )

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
  const kind =
    filters.kind && kindValues.includes(filters.kind)
      ? (filters.kind as TestItemKind)
      : null

  const query = useTestItems({
    filter: {
      search: filters.search,
      department_id: filters.department,
      test_type: testType,
      kind,
      is_active: filters.active,
    },
    sort,
    page,
    per_page: perPage,
  })

  function setFilter(next: Parameters<typeof setFilters>[0]) {
    setFilters(next)
    resetPage()
  }

  const statusValue =
    filters.active === null ? null : filters.active ? ACTIVE : INACTIVE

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
              placeholder="Code, name or short name"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </InputGroup>
        </Field>
        <FilterSelect
          id="filter_department"
          label="Department"
          className="w-56"
          value={
            filters.department === null ? null : String(filters.department)
          }
          allLabel="All departments"
          options={departmentLabels}
          onChange={(value) =>
            setFilter({ department: value === null ? null : Number(value) })
          }
        />
        <FilterSelect
          id="filter_test_type"
          label="Test type"
          value={testType}
          allLabel="All test types"
          options={testTypeLabels}
          onChange={(value) => setFilter({ test_type: value })}
        />
        <FilterSelect
          id="filter_kind"
          label="Kind"
          value={kind}
          allLabel="All kinds"
          options={testItemKindLabels}
          onChange={(value) => setFilter({ kind: value })}
        />
        <FilterSelect
          id="filter_status"
          label="Status"
          className="w-40"
          value={statusValue}
          allLabel="All statuses"
          options={{ [ACTIVE]: "Active", [INACTIVE]: "Inactive" }}
          onChange={(value) =>
            setFilter({ active: value === null ? null : value === ACTIVE })
          }
        />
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
        sortableColumns={testItemSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No exams found"
      />
    </div>
  )
}
