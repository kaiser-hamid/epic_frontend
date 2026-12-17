"use client"

import { PencilIcon, SearchIcon } from "lucide-react"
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
import { DiscountPolicyDialog } from "@/modules/shared/billing/discount-policies/components/discount-policy-dialog"
import { useDiscountPolicies } from "@/modules/shared/billing/discount-policies/queries"
import { discountGroups } from "@/modules/shared/billing/discount-policies/schemas"
import type { DiscountPolicy } from "@/modules/shared/billing/discount-policies/types"
import {
  patientTypeLabels,
  type PatientType,
} from "@/modules/shared/billing/enums"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import {
  discountGroupLabels,
  type DiscountGroup,
} from "@/modules/shared/test-catalog/enums"

/** Short rate column headers (the full label shows on hover), so the table fits one screen. */
const rateHeaders: Record<DiscountGroup, string> = {
  pathology_regular: "Path. Reg.",
  pathology_special: "Path. Spl.",
  imaging: "Imaging",
  ct_mri: "MRI & CT",
  vaccination: "Vaccine",
  physiotherapy: "Physio",
  daycare: "Daycare",
  blood_bank: "Blood Bank",
  outsourcing: "Outsrc.",
}

const percentFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
})

const helper = dataTableColumnHelper<DiscountPolicy>()

/** Policy, one column per discount group, status; Edit for managers. The patient type is a filter, not a column. */
function columnsFor(onEdit: ((policy: DiscountPolicy) => void) | null) {
  return helper.columns([
    helper.accessor("name", {
      header: "Policy",
      cell: ({ row }) => (
        <div className="flex max-w-72 min-w-48 flex-col gap-0.5 whitespace-normal">
          <span className="font-medium">{row.original.name}</span>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {row.original.code}
            {row.original.is_custom ? (
              <Badge variant="secondary">Custom</Badge>
            ) : null}
          </span>
        </div>
      ),
    }),
    ...discountGroups.map((group, index) =>
      helper.display({
        id: group,
        header: () => (
          <span title={discountGroupLabels[group]}>{rateHeaders[group]}</span>
        ),
        cell: ({ row }) => {
          const percent = row.original.rates[index]?.discount_percent ?? 0
          return percent === 0 ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <span className="tabular-nums">
              {percentFormat.format(percent)}%
            </span>
          )
        },
      })
    ),
    helper.accessor("is_active", {
      header: "Status",
      cell: (info) =>
        info.getValue() ? (
          <Badge variant="success">Active</Badge>
        ) : (
          <Badge variant="destructive">Inactive</Badge>
        ),
    }),
    ...(onEdit
      ? [
          helper.display({
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${row.original.name}`}
                title="Edit"
                onClick={() => onEdit(row.original)}
              >
                <PencilIcon />
              </Button>
            ),
          }),
        ]
      : []),
  ])
}

const ALL = "all"
const ACTIVE = "active"
const INACTIVE = "inactive"

/**
 * Marketing > Discount Policies: the discount table, one row per policy with its percent per
 * discount group, in table order. It searches code or name and filters by patient type and
 * status; managers edit a policy's rates and status in a popup
 * (`DiscountPolicyDialog`). Policies are seeded, so
 * none is added or deleted here.
 */
export function DiscountPolicyList() {
  const canManage = useCan(SharedPermission.DiscountPolicyManage)
  const { page, perPage, setPage, resetPage } = useListParams()
  const [filters, setFilters] = useQueryStates(
    {
      search: parseAsString,
      type: parseAsString,
      active: parseAsBoolean,
    },
    { history: "replace" }
  )
  const [editing, setEditing] = useState<DiscountPolicy | null>(null)
  const columns = useMemo(
    () => columnsFor(canManage ? setEditing : null),
    [canManage]
  )

  const searchInputProps = useFilterInput(filters.search, (search) => {
    setFilters({ search })
    resetPage()
  })

  const patientType =
    filters.type && filters.type in patientTypeLabels
      ? (filters.type as PatientType)
      : null

  const query = useDiscountPolicies({
    filter: {
      search: filters.search,
      patient_type: patientType,
      is_active: filters.active,
    },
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
              {...searchInputProps}
            />
          </InputGroup>
        </Field>
        <Field className="w-72">
          <FieldLabel htmlFor="filter_patient_type">Patient type</FieldLabel>
          <Select
            value={patientType ?? ALL}
            onValueChange={(value) => {
              setFilters({ type: value === ALL ? null : value })
              resetPage()
            }}
          >
            <SelectTrigger id="filter_patient_type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All patient types</SelectItem>
              {Object.entries(patientTypeLabels).map(([value, label]) => (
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
      </div>

      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No discount policies found"
      />

      {editing ? (
        <DiscountPolicyDialog
          key={editing.id}
          policy={editing}
          open
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null)
            }
          }}
        />
      ) : null}
    </div>
  )
}
