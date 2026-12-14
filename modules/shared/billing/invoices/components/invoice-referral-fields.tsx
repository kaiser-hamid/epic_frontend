"use client"

import { PlusIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { flushSync } from "react-dom"
import {
  useController,
  useFormContext,
  useWatch,
  type FieldValues,
} from "react-hook-form"

import { AutocompleteInput } from "@/components/autocomplete-input"
import { focusNextField } from "@/components/form"
import { ReadonlyInput } from "@/components/readonly-input"
import { RequiredMark } from "@/components/required-mark"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { CheckboxControl, TextControl } from "@/components/form-controls"
import type { InvoiceValues } from "@/modules/shared/billing/invoices/schemas"
import type { InvoiceReferral } from "@/modules/shared/billing/invoices/types"
import { useDoctorLookup } from "@/modules/shared/doctor/queries"
import type { Doctor } from "@/modules/shared/doctor/types"
import { designationLabel } from "@/modules/shared/auth/enums"
import { useStaffLookup } from "@/modules/shared/staff/queries"
import type { Staff } from "@/modules/shared/staff/types"

const DOCTOR = "referral.doctor_id"
const SECOND_DOCTOR = "referral.second_doctor_id"
const STAFF = "referral.referred_by_staff_id"

/** A doctor as a bill names it (`InvoiceReferralResource`), or as the lookup found it. */
type DoctorChoice = Pick<Doctor, "id" | "code" | "name" | "degree"> &
  Partial<Pick<Doctor, "address" | "phone">>

/**
 * Who sent the patient. Doctors and staff are looked up; only their ids are sent, the
 * other details are shown for checking. `initial` is the bill's referral the form starts from
 * (Referral Change); `showRemarkAndStaff` false leaves out the remark and the marketing staff,
 * which Referral Change does not change.
 */
export function InvoiceReferralFields({
  initial = null,
  showRemarkAndStaff = true,
}: {
  initial?: InvoiceReferral | null
  showRemarkAndStaff?: boolean
} = {}) {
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
    <div className="flex flex-col gap-2">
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
        initial={doctorChoice(initial?.doctor)}
      >
        {showRemarkAndStaff ? (
          <TextControl
            name="referral.remark"
            label="Remarks"
            className="sm:col-span-4"
            disabled={isSelfReferral}
          />
        ) : null}
      </DoctorFields>
      {showSecond ? (
        <DoctorFields
          name={SECOND_DOCTOR}
          title="Second Reffered"
          onRemove={removeSecond}
          initial={doctorChoice(initial?.second_doctor)}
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
      {showRemarkAndStaff ? <StaffFields /> : null}
    </div>
  )
}

/** The bill's doctor as the doctor fields show it; null when it has none. */
function doctorChoice(
  doctor: Record<string, unknown> | null | undefined
): DoctorChoice | null {
  if (!doctor || typeof doctor.id !== "number") {
    return null
  }
  return {
    id: doctor.id,
    code: String(doctor.code ?? ""),
    name: String(doctor.name ?? ""),
    degree: typeof doctor.degree === "string" ? doctor.degree : null,
  }
}

/** Code and name; then the degree; then the chamber address. */
function doctorItem(doctor: DoctorChoice) {
  return (
    <div className="flex flex-col">
      <span>
        <span className="font-medium">{doctor.code}</span> · {doctor.name}
      </span>
      {doctor.degree ? (
        <span className="text-xs text-muted-foreground">{doctor.degree}</span>
      ) : null}
      {doctor.address ? (
        <span className="text-xs text-muted-foreground">{doctor.address}</span>
      ) : null}
    </div>
  )
}

/**
 * A referring doctor picked on the bill. Code and name both search; picking fills the rest
 * read-only. `initial` is the doctor the field starts with, shown while the field still holds
 * its id (a toggle of self referral clears it).
 */
export function DoctorFields({
  name,
  title,
  disabled = false,
  required: requiredOverride,
  onRemove,
  initial = null,
  children,
}: {
  name: typeof DOCTOR | typeof SECOND_DOCTOR
  title: string
  disabled?: boolean
  /** Adds the red asterisk; the server decides. Defaults to the referral's rule. */
  required?: boolean
  onRemove?: () => void
  initial?: DoctorChoice | null
  /** Extra fields at the end of the grid. */
  children?: React.ReactNode
}) {
  const { control } = useFormContext<InvoiceValues>()
  // The referring doctor is needed unless self referral; the second one is optional.
  const required = requiredOverride ?? (!disabled && !onRemove)
  const {
    field: { ref: inputRef, onChange, onBlur, value },
    fieldState,
  } = useController({ control, name })
  const [selected, setSelected] = useState<DoctorChoice | null>(() =>
    initial !== null && value === initial.id ? initial : null
  )
  const [code, setCode] = useState(selected?.code ?? "")
  const [doctorName, setDoctorName] = useState(selected?.name ?? "")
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

  function pick(doctor: DoctorChoice) {
    setSelected(doctor)
    setCode(doctor.code)
    setDoctorName(doctor.name)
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
      className="grid gap-x-3 gap-y-2 rounded-lg border p-2 sm:grid-cols-6"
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
          Doctor code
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
 * The staff member who brought the patient (optional). Code and name both search, like the
 * doctor; picking fills both and shows the designation. `name` is the field holding the user
 * id (any form); `initial` is the staff member it starts with (Order Update: the bill's).
 */
export function StaffFields({
  name = STAFF,
  title = "Reffered by Employee(Marketing)",
  required = false,
  initial = null,
}: {
  name?: string
  title?: string
  /** Adds the red asterisk; the server decides. */
  required?: boolean
  initial?: Staff | null
}) {
  const { control } = useFormContext<FieldValues>()
  const {
    field: { ref: inputRef, onChange, onBlur },
    fieldState,
  } = useController({ control, name })
  const [selected, setSelected] = useState<Staff | null>(initial)
  const [code, setCode] = useState(initial?.employee_id ?? "")
  const [staffName, setStaffName] = useState(initial?.name ?? "")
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
      className="grid gap-x-3 gap-y-2 rounded-lg border p-2 sm:grid-cols-6"
    >
      <p className="text-sm font-medium sm:col-span-6">{title}</p>
      <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
        <FieldLabel htmlFor={name}>
          Employee code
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
