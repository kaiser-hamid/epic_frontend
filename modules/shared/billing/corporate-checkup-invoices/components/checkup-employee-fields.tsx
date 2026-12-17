"use client"

import { useState } from "react"
import { useFormContext, useFormState, useWatch } from "react-hook-form"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { DateTime } from "@/components/date-time"
import { labelGridClass, sideLabelClass } from "@/components/form-controls"
import { ReadonlyInput } from "@/components/readonly-input"
import { RequiredMark } from "@/components/required-mark"
import { SearchableSelect } from "@/components/searchable-select"
import { FieldError, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import {
  useCheckupCompanyOptions,
  useCheckupEmployeeSearch,
} from "@/modules/shared/billing/corporate-checkup-invoices/queries"
import type { CorporateCheckupInvoiceValues } from "@/modules/shared/billing/corporate-checkup-invoices/schemas"
import type { CheckupEmployee } from "@/modules/shared/billing/corporate-checkup-invoices/types"
import type { CorporateEmployee } from "@/modules/shared/billing/corporate-checkups/types"
import { bloodGroupLabels, genderLabels } from "@/modules/shared/patient/enums"

const COMPANY = "corporate_id"
const EMPLOYEE = "corporate_employee_id"

/** "E-1023 · Rahim Uddin": the employee as the lookup shows them once picked. */
function employeeText(
  employee: Pick<CorporateEmployee, "employee_code" | "name">
) {
  return `${employee.employee_code} · ${employee.name}`
}

/**
 * A lookup result: the name, then the employee ID and phone. One already checked up is shown
 * greyed out with their bill, and can't be picked.
 */
function employeeOption(employee: CorporateEmployee) {
  return (
    <div className="flex w-full flex-col">
      <span className="font-medium">{employee.name}</span>
      <span className="text-xs text-muted-foreground">
        {employee.employee_code} · {employee.phone}
      </span>
      {employee.checkup ? (
        <span className="text-xs text-destructive">
          Checkup done · {employee.checkup.invoice_no} ·{" "}
          <DateTime value={employee.checkup.billed_at} dateOnly />
        </span>
      ) : null}
    </div>
  )
}

/** One read-only value of the patient's details, label beside it. */
function Detail({
  id,
  label,
  value,
  className,
}: {
  id: string
  label: string
  value: string | null | undefined
  className?: string
}) {
  return (
    <div
      className={cn(
        "col-span-2 grid grid-cols-subgrid items-center gap-x-1",
        className
      )}
    >
      <FieldLabel htmlFor={id} className={sideLabelClass}>
        {label}
      </FieldLabel>
      <div className="col-start-2 col-end-[-1] min-w-0">
        <ReadonlyInput id={id} value={value} />
      </div>
    </div>
  )
}

/**
 * The patient section of Corp. Pre-health Entry. The cashier picks the company (a searchable list
 * of those engaged for the checkup), then finds the employee by name, employee ID or phone (Enter
 * searches). The picked employee's details fill the section read-only, with the company's address
 * as the patient's: the bill registers the patient from them. Changing the company, or editing the
 * found employee's text, clears the pick. `employee` is the picked employee as loaded in full.
 */
export function CheckupEmployeeFields({
  employee,
  loading,
  disabled,
}: {
  employee: CheckupEmployee | undefined
  loading: boolean
  disabled: boolean
}) {
  const { control, setValue, clearErrors, getFieldState } =
    useFormContext<CorporateCheckupInvoiceValues>()
  const formState = useFormState({ control, name: [COMPANY, EMPLOYEE] })
  const [companyId, employeeId] = useWatch({
    control,
    name: [COMPANY, EMPLOYEE],
  })
  const companies = useCheckupCompanyOptions()
  const [text, setText] = useState("")
  const [search, setSearch] = useState("")
  const lookup = useCheckupEmployeeSearch(companyId, search)
  const companyError = getFieldState(COMPANY, formState).error
  const employeeError = getFieldState(EMPLOYEE, formState).error
  const picked = employeeId !== undefined

  const companyLabels = Object.fromEntries(
    (companies.data ?? []).map((company) => [
      String(company.id),
      `${company.code} · ${company.name}`,
    ])
  )

  function clearEmployee() {
    setValue(EMPLOYEE, undefined as unknown as number, { shouldDirty: true })
  }

  function pickCompany(next: string) {
    const nextId = next === "" ? undefined : Number(next)
    if (nextId === companyId) {
      return
    }
    setValue(COMPANY, nextId as number, { shouldDirty: true })
    clearErrors(COMPANY)
    clearEmployee()
    setText("")
    setSearch("")
  }

  function pickEmployee(option: CorporateEmployee) {
    setText(employeeText(option))
    setValue(EMPLOYEE, option.id, { shouldDirty: true })
    clearErrors(EMPLOYEE)
  }

  return (
    <div
      className={cn(
        labelGridClass,
        "grid-cols-[auto_minmax(8rem,1.4fr)_auto_minmax(7rem,1fr)_auto_minmax(7rem,1fr)]"
      )}
    >
      <div className="col-span-6 grid grid-cols-subgrid items-start gap-x-1">
        <FieldLabel htmlFor={COMPANY} className={sideLabelClass}>
          Company
          <RequiredMark />
        </FieldLabel>
        <div className="col-start-2 col-end-4 flex min-w-0 flex-col gap-0.5">
          <SearchableSelect
            id={COMPANY}
            value={companyId === undefined ? "" : String(companyId)}
            onChange={pickCompany}
            labels={companyLabels}
            placeholder={
              companies.isPending ? "Loading companies…" : "Select the company"
            }
            searchPlaceholder="Code or name"
            emptyText="No company engaged for the checkup."
            invalid={companyError !== undefined}
            disabled={disabled || companies.isPending}
          />
          <FieldError errors={[companyError]} />
        </div>
        <FieldLabel htmlFor={EMPLOYEE} className={sideLabelClass}>
          Employee
          <RequiredMark />
        </FieldLabel>
        <div className="col-start-5 col-end-[-1] flex min-w-0 flex-col gap-0.5">
          <AutocompleteInput
            id={EMPLOYEE}
            placeholder={
              companyId === undefined
                ? "Select the company first"
                : "Name, employee ID or phone, then Enter"
            }
            aria-invalid={employeeError !== undefined}
            disabled={disabled || companyId === undefined}
            value={text}
            onValueChange={(next) => {
              setText(next)
              if (picked) {
                clearEmployee()
              }
            }}
            onSearch={(term) =>
              term === search ? void lookup.refetch() : setSearch(term)
            }
            items={lookup.data}
            loading={lookup.isFetching && !lookup.data}
            error={lookup.isError}
            picked={picked}
            getKey={(option) => String(option.id)}
            isItemDisabled={(option) => option.checkup !== null}
            renderItem={employeeOption}
            onSelect={pickEmployee}
            listClassName="w-96"
          />
          <FieldError errors={[employeeError]} />
        </div>
      </div>

      {picked && loading ? (
        <Skeleton className="col-span-6 h-24 w-full" />
      ) : (
        <>
          <Detail id="checkup_name" label="Patient" value={employee?.name} />
          <Detail
            id="checkup_employee_code"
            label="Employee ID"
            value={employee?.employee_code}
          />
          <Detail id="checkup_phone" label="Phone" value={employee?.phone} />
          <Detail
            id="checkup_gender"
            label="Gender"
            value={employee ? genderLabels[employee.gender] : null}
          />
          <Detail id="checkup_age" label="Age" value={employee?.age_label} />
          <Detail
            id="checkup_blood_group"
            label="Blood group"
            value={
              employee?.blood_group
                ? bloodGroupLabels[employee.blood_group]
                : null
            }
          />
          <Detail
            id="checkup_designation"
            label="Designation"
            value={employee?.designation}
          />
          <Detail
            id="checkup_national_id"
            label="NID"
            value={employee?.national_id}
          />
          <Detail
            id="checkup_group"
            label="Exam group"
            value={employee?.group.name}
          />
          <Detail
            id="checkup_address"
            label="Address"
            value={employee?.address}
            className="col-span-6"
          />
        </>
      )}
    </div>
  )
}
