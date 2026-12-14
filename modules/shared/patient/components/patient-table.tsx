"use client"

import { PencilIcon, SearchIcon } from "lucide-react"
import { parseAsString, useQueryStates } from "nuqs"
import { useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { RowActions } from "@/components/data-table/row-actions"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { ScanFilter } from "@/components/list-filters"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { useFilterInput } from "@/hooks/use-filter-input"
import { PatientEditDialog } from "@/modules/shared/patient/components/patient-edit-dialog"
import { genderLabels } from "@/modules/shared/patient/enums"
import { usePatients } from "@/modules/shared/patient/queries"
import type { Patient } from "@/modules/shared/patient/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"

const helper = dataTableColumnHelper<Patient>()

/** The list's sortable columns (`ListPatients`). */
const sortableColumns = ["name", "created_at"] as const

function patientColumns(onEdit: ((patient: Patient) => void) | null) {
  return helper.columns([
    helper.accessor("patient_no", {
      header: "Patient no",
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    helper.accessor("name", { header: "Name" }),
    helper.accessor("age_label", {
      header: "Age",
      cell: (info) => info.getValue() ?? "—",
    }),
    helper.accessor("gender", {
      header: "Gender",
      cell: (info) => {
        const gender = info.getValue()
        return gender ? genderLabels[gender] : "—"
      },
    }),
    helper.accessor("phone", {
      header: "Phone",
      cell: (info) => info.getValue() ?? "—",
    }),
    helper.accessor("address", {
      header: "Address",
      cell: (info) => (
        <span className="line-clamp-2 max-w-72 whitespace-normal">
          {info.getValue() ?? "—"}
        </span>
      ),
    }),
    helper.accessor("created_at", {
      header: "Registered",
      cell: (info) => <DateTime value={info.getValue()} />,
    }),
    helper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        onEdit ? (
          <RowActions label={row.original.patient_no}>
            <DropdownMenuItem onSelect={() => onEdit(row.original)}>
              <PencilIcon />
              Edit
            </DropdownMenuItem>
          </RowActions>
        ) : null,
    }),
  ])
}

/**
 * Patient Demography: every branch's patients, newest first. Patient no (focused on load) finds
 * one patient exactly; the other filter matches part of the name, phone or address. Both apply on
 * Enter or when the field is left, and stay in the URL. Each row's menu offers Edit to those who
 * may change patients.
 */
export function PatientTable() {
  const canEdit = useCan(SharedPermission.PatientUpdate)
  const [editing, setEditing] = useState<Patient | null>(null)
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams({
    defaultSort: "-created_at",
  })
  const [filters, setFilters] = useQueryStates(
    { patient_no: parseAsString, search: parseAsString },
    { history: "replace" }
  )

  function update(next: Parameters<typeof setFilters>[0]) {
    setFilters(next)
    resetPage()
  }

  const searchInputProps = useFilterInput(filters.search, (search) =>
    update({ search })
  )

  const query = usePatients({
    filter: { patient_no: filters.patient_no, search: filters.search },
    sort,
    page,
    per_page: perPage,
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <ScanFilter
          id="filter_patient_no"
          label="Patient no"
          value={filters.patient_no}
          onCommit={(patientNo) => update({ patient_no: patientNo })}
          autoFocus
        />
        <Field className="w-full sm:w-80">
          <FieldLabel htmlFor="filter_search">
            Name, phone or address
          </FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              id="filter_search"
              placeholder="Type and press Enter"
              {...searchInputProps}
            />
          </InputGroup>
        </Field>
      </div>

      <DataTable
        columns={patientColumns(canEdit ? setEditing : null)}
        data={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        sort={sort}
        onSortChange={setSort}
        sortableColumns={sortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No patients found"
      />

      <PatientEditDialog
        patient={editing}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null)
          }
        }}
      />
    </div>
  )
}
