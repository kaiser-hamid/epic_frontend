"use client"

import { PlusIcon, SearchIcon } from "lucide-react"
import {
  parseAsBoolean,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs"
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { DiscountReferenceRowActions } from "@/modules/shared/billing/discount-references/components/discount-reference-actions"
import { DiscountReferenceDialog } from "@/modules/shared/billing/discount-references/components/discount-reference-dialog"
import {
  defaultMarketingList,
  marketingList,
  marketingLists,
  type MarketingList,
} from "@/modules/shared/billing/discount-references/lists"
import { useDiscountReferences } from "@/modules/shared/billing/discount-references/queries"
import {
  discountReferenceSortableColumns,
  type DiscountReferenceRecord,
} from "@/modules/shared/billing/discount-references/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

const helper = dataTableColumnHelper<DiscountReferenceRecord>()

/** The list's columns: Kind only on the lists with kinds, the actions menu only for managers. */
function columnsFor(list: MarketingList, canManage: boolean) {
  return helper.columns([
    helper.accessor("code", {
      header: "Code",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("name", { header: "Name" }),
    ...(list.kinds
      ? [
          helper.accessor("kind", {
            header: "Kind",
            cell: (info) => info.getValue()?.label ?? "—",
          }),
        ]
      : []),
    helper.accessor("address", {
      header: "Address",
      cell: (info) => info.getValue() ?? "—",
    }),
    helper.accessor("phone", {
      header: "Phone",
      cell: (info) => info.getValue() ?? "—",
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
              <DiscountReferenceRowActions list={list} record={row.original} />
            ),
          }),
        ]
      : []),
  ])
}

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"

const listSlugs = marketingLists.map((list) => list.slug)

/**
 * Config > Marketing: one tab per discount reference list (corporates, labs, vendors, sister
 * concerns, directors & shareholders, special doctors & wards), the tab kept in the URL
 * (`?list=`). Each list searches code, name or phone, filters by status (and kind where it has
 * one), and lets managers add, edit, activate / deactivate and delete entries.
 */
export function DiscountReferenceLists() {
  const canManage = useCan(SharedPermission.DiscountReferenceManage)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    {
      list: parseAsStringLiteral(listSlugs).withDefault(
        defaultMarketingList.slug
      ),
      search: parseAsString,
      active: parseAsBoolean,
      kind: parseAsString,
    },
    { history: "replace" }
  )
  const list = marketingList(filters.list)
  const columns = useMemo(() => columnsFor(list, canManage), [list, canManage])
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

  const kind =
    list.kinds && filters.kind && filters.kind in list.kinds
      ? filters.kind
      : null

  const query = useDiscountReferences(list, {
    filter: { search: filters.search, is_active: filters.active, kind },
    sort,
    page,
    per_page: perPage,
  })

  function switchList(slug: string) {
    setSearchInput("")
    setFilters({
      list: marketingList(slug).slug,
      search: null,
      active: null,
      kind: null,
    })
    setSort(null)
  }

  const statusValue =
    filters.active === null ? ALL : filters.active ? ACTIVE : INACTIVE

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={list.slug} onValueChange={switchList}>
        <TabsList className="flex-wrap">
          {marketingLists.map((option) => (
            <TabsTrigger
              key={option.slug}
              value={option.slug}
              className="data-active:bg-primary data-active:text-primary-foreground data-active:hover:text-primary-foreground"
            >
              {option.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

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
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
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
        {list.kinds ? (
          <Field className="w-48">
            <FieldLabel htmlFor="filter_kind">Kind</FieldLabel>
            <Select
              value={kind ?? ALL}
              onValueChange={(value) => {
                setFilters({ kind: value === ALL ? null : value })
                resetPage()
              }}
            >
              <SelectTrigger id="filter_kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All kinds</SelectItem>
                {Object.entries(list.kinds).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {canManage ? (
          <Button className="ml-auto" onClick={() => setAdding(true)}>
            <PlusIcon data-icon="inline-start" />
            Add {list.noun}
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
        sortableColumns={discountReferenceSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle={`No ${list.label.toLowerCase()} found`}
      />

      {adding ? (
        <DiscountReferenceDialog
          key={list.slug}
          list={list}
          record={null}
          open
          onOpenChange={setAdding}
        />
      ) : null}
    </div>
  )
}
