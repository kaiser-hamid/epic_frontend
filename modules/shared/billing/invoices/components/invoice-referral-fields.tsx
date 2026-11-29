"use client"

import { PlusIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { flushSync } from "react-dom"
import { useController, useFormContext, useWatch } from "react-hook-form"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { focusNextField } from "@/components/form"
import { ReadonlyInput } from "@/components/readonly-input"
import { RequiredMark } from "@/components/required-mark"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { CheckboxControl, TextControl } from "@/components/form-controls"
import type { InvoiceValues } from "@/modules/shared/billing/invoices/schemas"
import { useDoctorLookup } from "@/modules/shared/doctor/queries"
import type { Doctor } from "@/modules/shared/doctor/types"
import { designationLabel } from "@/modules/shared/auth/enums"
import { useStaffLookup } from "@/modules/shared/staff/queries"
import type { Staff } from "@/modules/shared/staff/types"

const DOCTOR = "referral.doctor_id"
const SECOND_DOCTOR = "referral.second_doctor_id"
const STAFF = "referral.referred_by_staff_id"

/**
 * Who sent the patient. Doctors and staff are looked up; only their ids are sent, the
 * other details are shown for checking.
 */
export function InvoiceReferralFields() {
  const { control, getValues, setValue, clearErrors } =
    useFormContext<InvoiceValues>()
  const isSelfReferral = useWatch({
    control,
    name: "referral.is_self_referral",
  })
  const [showSecond, setShowSecond] = useState(
    () => getValues(SECOND_DOCTOR) !== undefined
  )

  function addSecond() {
    flushSync(() => setShowSecond(true))
    document.getElementById(SECOND_DOCTOR)?.focus()
  }

  function removeSecond() {
    setValue(SECOND_DOCTOR, undefined)
    clearErrors(SECOND_DOCTOR)
    setShowSecond(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <CheckboxControl
        name="referral.is_self_referral"
        label="Self referral"
        onCheckedChange={(checked) => {
          // The backend rejects a doctor on a self referral.
          if (checked) {
            setValue(DOCTOR, undefined)
            clearErrors(DOCTOR)
          }
        }}
      />
      <DoctorFields
        // Remounting clears the typed code and name when self referral is toggled.
        key={isSelfReferral ? "self" : "doctor"}
        name={DOCTOR}
        title="Reffered doctor"
        disabled={isSelfReferral}
      >
        <TextControl
          name="referral.remark"
          label="Remarks"
          className="sm:col-span-4"
          disabled={isSelfReferral}
        />
      </DoctorFields>
      {showSecond ? (
        <DoctorFields
          name={SECOND_DOCTOR}
          title="Second Reffered"
          onRemove={removeSecond}
        />
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={addSecond}
        >
          <PlusIcon data-icon="inline-start" />
          Second ref
        </Button>
      )}
      <StaffFields />
    </div>
  )
}

function doctorItem(doctor: Doctor) {
  return (
    <div className="flex flex-col">
      <span>
        <span className="font-medium">{doctor.code}</span> · {doctor.name}
      </span>
      {doctor.degree ? (
        <span className="text-xs text-muted-foreground">{doctor.degree}</span>
      ) : null}
    </div>
  )
}

/** "Dr. Ashok Kumar - MBBS, DCH": the doctor as a discount reference shows them. */
function doctorWithDegree(doctor: Doctor): string {
  return doctor.degree ? `${doctor.name} - ${doctor.degree}` : doctor.name
}

/**
 * A doctor picked on the bill: the referring doctors, and the discount reference doctor of the
 * Doctors patient type. Code and name both search; picking fills the rest read-only. As a
 * discount reference (`asReference`) it shows only "Code" and the name with the degree.
 */
export function DoctorFields({
  name,
  title,
  disabled = false,
  required: requiredOverride,
  asReference = false,
  onRemove,
  children,
}: {
  name: typeof DOCTOR | typeof SECOND_DOCTOR | "discount_doctor_id"
  title: string
  disabled?: boolean
  /** Adds the red asterisk; the server decides. Defaults to the referral's rule. */
  required?: boolean
  asReference?: boolean
  onRemove?: () => void
  /** Extra fields at the end of the grid. */
  children?: React.ReactNode
}) {
  const { control } = useFormContext<InvoiceValues>()
  // The referring doctor is needed unless self referral; the second one is optional.
  const required = requiredOverride ?? (!disabled && !onRemove)
  const {
    field: { ref: inputRef, onChange, onBlur },
    fieldState,
  } = useController({ control, name })
  const [selected, setSelected] = useState<Doctor | null>(null)
  const [code, setCode] = useState("")
  const [doctorName, setDoctorName] = useState("")
  // Code and name share one search: Enter in either runs it for that field's text.
  const [search, setSearch] = useState("")
  const lookup = useDoctorLookup(search)
  const nameId = `${name}.name`

  const listProps = {
    onSearch: (term: string) =>
      term === search ? void lookup.refetch() : setSearch(term),
    items: lookup.data,
    loading: lookup.isFetching && !lookup.data,
    error: lookup.isError,
    picked: selected !== null,
    getKey: (doctor: Doctor) => String(doctor.id),
    renderItem: doctorItem,
    disabled,
    onSelect: pick,
  }

  function edit(next: { code: string; name: string }) {
    setCode(next.code)
    setDoctorName(next.name)
    if (selected) {
      setSelected(null)
      onChange(undefined)
    }
  }

  function pick(doctor: Doctor) {
    setSelected(doctor)
    setCode(doctor.code)
    setDoctorName(asReference ? doctorWithDegree(doctor) : doctor.name)
    onChange(doctor.id)
    // Degree, address and contact are read-only: on to the next editable field.
    const nameInput = document.getElementById(nameId)
    if (nameInput) {
      focusNextField(nameInput)
    }
  }

  return (
    <div
      role="group"
      aria-label={title}
      className="grid gap-3 rounded-lg border p-3 sm:grid-cols-6"
    >
      <div className="flex min-h-7 items-center justify-between sm:col-span-6">
        <p className="text-sm font-medium">{title}</p>
        {onRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${title.toLowerCase()}`}
            onClick={onRemove}
          >
            <XIcon />
          </Button>
        ) : null}
      </div>
      <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
        <FieldLabel htmlFor={name}>
          {asReference ? "Code" : "Doctor code"}
          {required ? <RequiredMark /> : null}
        </FieldLabel>
        <AutocompleteInput
          {...listProps}
          id={name}
          ref={inputRef}
          value={code}
          onValueChange={(text) =>
            edit({ code: text, name: selected ? "" : doctorName })
          }
          onBlur={onBlur}
          aria-invalid={fieldState.invalid}
        />
        <FieldError errors={[fieldState.error]} />
      </Field>
      <Field className="sm:col-span-4">
        <FieldLabel htmlFor={nameId}>
          Doctor name
          {required ? <RequiredMark /> : null}
        </FieldLabel>
        <AutocompleteInput
          {...listProps}
          id={nameId}
          value={doctorName}
          onValueChange={(text) =>
            edit({ code: selected ? "" : code, name: text })
          }
          aria-invalid={fieldState.invalid}
        />
      </Field>
      {asReference ? null : (
        <>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor={`${name}.degree`}>Degree</FieldLabel>
            <ReadonlyInput id={`${name}.degree`} value={selected?.degree} />
          </Field>
          <Field className="sm:col-span-4">
            <FieldLabel htmlFor={`${name}.address`}>Address</FieldLabel>
            <ReadonlyInput id={`${name}.address`} value={selected?.address} />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor={`${name}.phone`}>Contact no</FieldLabel>
            <ReadonlyInput id={`${name}.phone`} value={selected?.phone} />
          </Field>
        </>
      )}
      {children}
    </div>
  )
}

function staffItem(staff: Staff) {
  return (
    <div className="flex flex-col">
      <span>
        <span className="font-medium">{staff.employee_id}</span> · {staff.name}
      </span>
      {staff.designation ? (
        <span className="text-xs text-muted-foreground">
          {designationLabel(staff.designation)}
        </span>
      ) : null}
    </div>
  )
}

/**
 * A staff member picked on the bill: by default the one who brought the patient (optional);
 * also the discount reference employee of the patient type. Code and name both search, like the
 * doctor; picking fills both and shows the designation. As a discount reference (`asReference`)
 * the code field is labelled "Code".
 */
export function StaffFields({
  name = STAFF,
  title = "Reffered by Employee(Marketing)",
  required = false,
  asReference = false,
}: {
  name?: typeof STAFF | "discount_employee_id"
  title?: string
  /** Adds the red asterisk; the server decides. */
  required?: boolean
  asReference?: boolean
}) {
  const { control } = useFormContext<InvoiceValues>()
  const {
    field: { ref: inputRef, onChange, onBlur },
    fieldState,
  } = useController({ control, name })
  const [selected, setSelected] = useState<Staff | null>(null)
  const [code, setCode] = useState("")
  const [staffName, setStaffName] = useState("")
  // Code and name share one search: Enter in either runs it for that field's text.
  const [search, setSearch] = useState("")
  const lookup = useStaffLookup(search)
  const nameId = `${name}.name`

  const listProps = {
    onSearch: (term: string) =>
      term === search ? void lookup.refetch() : setSearch(term),
    items: lookup.data,
    loading: lookup.isFetching && !lookup.data,
    error: lookup.isError,
    picked: selected !== null,
    getKey: (staff: Staff) => String(staff.id),
    renderItem: staffItem,
    listClassName: "w-80",
    onSelect: pick,
  }

  function edit(next: { code: string; name: string }) {
    setCode(next.code)
    setStaffName(next.name)
    if (selected) {
      setSelected(null)
      onChange(undefined)
    }
  }

  function pick(staff: Staff) {
    setSelected(staff)
    setCode(staff.employee_id)
    setStaffName(staff.name)
    onChange(staff.id)
    // The designation is read-only: on to the next editable field.
    const nameInput = document.getElementById(nameId)
    if (nameInput) {
      focusNextField(nameInput)
    }
  }

  return (
    <div
      role="group"
      aria-label={title}
      className="grid gap-3 rounded-lg border p-3 sm:grid-cols-6"
    >
      <p className="text-sm font-medium sm:col-span-6">{title}</p>
      <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
        <FieldLabel htmlFor={name}>
          {asReference ? "Code" : "Employee code"}
          {required ? <RequiredMark /> : null}
        </FieldLabel>
        <AutocompleteInput
          {...listProps}
          id={name}
          ref={inputRef}
          value={code}
          onValueChange={(text) =>
            edit({ code: text, name: selected ? "" : staffName })
          }
          onBlur={onBlur}
          aria-invalid={fieldState.invalid}
        />
        <FieldError errors={[fieldState.error]} />
      </Field>
      <Field className="sm:col-span-2">
        <FieldLabel htmlFor={nameId}>Employee name</FieldLabel>
        <AutocompleteInput
          {...listProps}
          id={nameId}
          value={staffName}
          onValueChange={(text) =>
            edit({ code: selected ? "" : code, name: text })
          }
          aria-invalid={fieldState.invalid}
        />
      </Field>
      <Field className="sm:col-span-2">
        <FieldLabel htmlFor={`${name}.designation`}>Designation</FieldLabel>
        <ReadonlyInput
          id={`${name}.designation`}
          value={selected ? designationLabel(selected.designation) : null}
        />
      </Field>
    </div>
  )
}
