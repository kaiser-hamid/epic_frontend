"use client"

import { SearchIcon } from "lucide-react"
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import { useEffect, useState } from "react"

import { dataTableColumnHelper } from "@/components/data-table/columns"
import { DataTable } from "@/components/data-table/data-table"
import { useListParams } from "@/components/data-table/use-list-params"
import { DateTime } from "@/components/date-time"
import { Money } from "@/components/money"
import { Badge } from "@/components/ui/badge"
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
import {
  BillingStatus,
  billingStatusLabels,
  DiscountApprovalStatus,
  InvoiceAction,
  PaymentStatus,
  paymentStatusLabels,
} from "@/modules/shared/billing/enums"
import { DiscountApprovalBadge } from "@/modules/shared/billing/invoices/components/discount-approval-badge"
import { InvoiceRowActions } from "@/modules/shared/billing/invoices/components/invoice-print-actions"
import { PaymentMethodBadge } from "@/modules/shared/billing/invoices/components/payment-method-badge"
import { PaymentStatusBadge } from "@/modules/shared/billing/invoices/components/payment-status-badge"
import { useInvoices } from "@/modules/shared/billing/invoices/queries"
import {
  invoiceSortableColumns,
  type Invoice,
} from "@/modules/shared/billing/invoices/types"
import { TestType, testTypeLabels } from "@/modules/shared/test-catalog/enums"

const ALL = "all"

const helper = dataTableColumnHelper<Invoice>()

const columns = helper.columns([
  helper.accessor("invoice_no", {
    header: "Invoice no",
    cell: (info) => <span className="font-medium">{info.getValue()}</span>,
  }),
  helper.display({
    id: "patient",
    header: "Patient",
    cell: ({ row }) => {
      const patient = row.original.patient
      if (!patient) {
        return "—"
      }
      return (
        <div className="flex flex-col">
          <span>{patient.name}</span>
          <span className="text-xs text-muted-foreground">
            {[patient.patient_no, patient.phone].filter(Boolean).join(" · ")}
          </span>
        </div>
      )
    },
  }),
  helper.display({
    id: "test_types",
    header: "Test types",
    // A bill may mix test types.
    cell: ({ row }) => (
      <div className="flex flex-wrap gap-1">
        {(row.original.test_types ?? []).map((testType) => (
          <Badge key={testType} variant="secondary">
            {testTypeLabels[testType]}
          </Badge>
        ))}
      </div>
    ),
  }),
  helper.display({
    id: "patient_type",
    header: "Patient type",
    // A discount waiting for the cash in-charge is flagged here.
    cell: ({ row }) => (
      <div className="flex flex-col items-start gap-1">
        {row.original.patient_type.label}
        {row.original.discount?.approval_status ===
        DiscountApprovalStatus.Pending ? (
          <DiscountApprovalBadge status={DiscountApprovalStatus.Pending} />
        ) : null}
      </div>
    ),
  }),
  helper.accessor("amount", {
    header: () => <span className="block text-right">Payable</span>,
    cell: (info) => (
      <Money paisa={info.getValue()} className="block text-right" />
    ),
  }),
  helper.accessor("due_amount", {
    header: () => <span className="block text-right">Due</span>,
    // Amounts only; the Payment status column says whether it is paid.
    cell: (info) => (
      <Money paisa={info.getValue()} className="block text-right" />
    ),
  }),
  helper.accessor("payment_status", {
    header: () => <span className="block text-center">Payment status</span>,
    cell: (info) => (
      <div className="flex justify-center">
        <PaymentStatusBadge status={info.getValue()} />
      </div>
    ),
  }),
  helper.accessor("payment_method", {
    header: "Payment method",
    cell: (info) => <PaymentMethodBadge method={info.getValue()} />,
  }),
  helper.accessor("status", {
    header: "Status",
    cell: (info) =>
      info.getValue() === BillingStatus.Active ? (
        billingStatusLabels.active
      ) : (
        <Badge variant="destructive">{billingStatusLabels.cancelled}</Badge>
      ),
  }),
  helper.accessor("billed_at", {
    header: "Billed",
    cell: (info) => <DateTime value={info.getValue()} />,
  }),
  helper.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <InvoiceRowActions
        invoiceId={row.original.id}
        invoiceNo={row.original.invoice_no}
        printable={row.original.allowed_actions.includes(InvoiceAction.Print)}
      />
    ),
  }),
])

/** Bill List: the session branch's bills, newest first. View, preview and print duplicate. */
export function InvoiceTable() {
  const { page, perPage, sort, setPage, setSort, resetPage } = useListParams({
    defaultSort: "-billed_at",
  })
  const [filters, setFilters] = useQueryStates(
    {
      search: parseAsString,
      invoice_no: parseAsString,
      test_type: parseAsStringLiteral(Object.values(TestType)),
      payment_status: parseAsStringLiteral(Object.values(PaymentStatus)),
    },
    { history: "replace" }
  )

  const [searchInput, setSearchInput] = useState(filters.search ?? "")
  const [invoiceNoInput, setInvoiceNoInput] = useState(filters.invoice_no ?? "")
  const debouncedSearch = useDebouncedValue(searchInput)
  const debouncedInvoiceNo = useDebouncedValue(invoiceNoInput)

  useEffect(() => {
    const search = debouncedSearch.trim() || null
    const invoiceNo = debouncedInvoiceNo.trim() || null
    if (search !== filters.search || invoiceNo !== filters.invoice_no) {
      setFilters({ search, invoice_no: invoiceNo })
      resetPage()
    }
  }, [
    debouncedSearch,
    debouncedInvoiceNo,
    filters.search,
    filters.invoice_no,
    setFilters,
    resetPage,
  ])

  const query = useInvoices({
    filter: {
      search: filters.search,
      invoice_no: filters.invoice_no,
      test_type: filters.test_type,
      payment_status: filters.payment_status,
    },
    sort,
    page,
    per_page: perPage,
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <InputGroup className="sm:max-w-48">
          <InputGroupInput
            placeholder="Invoice no"
            aria-label="Invoice no"
            value={invoiceNoInput}
            onChange={(event) => setInvoiceNoInput(event.target.value)}
          />
        </InputGroup>
        <InputGroup className="sm:max-w-xs">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Patient name, phone or number"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </InputGroup>
        <Select
          value={filters.test_type ?? ALL}
          onValueChange={(value) => {
            setFilters({
              test_type: value === ALL ? null : (value as TestType),
            })
            resetPage()
          }}
        >
          <SelectTrigger className="sm:w-44" aria-label="Test type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All bills</SelectItem>
            {Object.values(TestType).map((testType) => (
              <SelectItem key={testType} value={testType}>
                {testTypeLabels[testType]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* "Awaiting payment" finds the online bills not paid yet. */}
        <Select
          value={filters.payment_status ?? ALL}
          onValueChange={(value) => {
            setFilters({
              payment_status: value === ALL ? null : (value as PaymentStatus),
            })
            resetPage()
          }}
        >
          <SelectTrigger className="sm:w-44" aria-label="Payment status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All payments</SelectItem>
            {Object.values(PaymentStatus).map((status) => (
              <SelectItem key={status} value={status}>
                {paymentStatusLabels[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
        sortableColumns={invoiceSortableColumns}
        onPageChange={setPage}
        getRowId={(row) => String(row.id)}
        emptyTitle="No bills"
      />
    </div>
  )
}
