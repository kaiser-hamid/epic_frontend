"use client"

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
import { sideLabelClass } from "@/components/form-controls"
import { ReadonlyInput } from "@/components/readonly-input"
import { RequiredMark } from "@/components/required-mark"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { cn } from "@/lib/utils"
import type { InvoiceValues } from "@/modules/shared/billing/invoices/schemas"
import type { InvoiceReferral } from "@/modules/shared/billing/invoices/types"
import { AddDoctorButton } from "@/modules/shared/doctor/components/add-doctor-dialog"
import { useDoctorLookup } from "@/modules/shared/doctor/queries"
import type { Doctor } from "@/modules/shared/doctor/types"
import { designationLabel } from "@/modules/shared/auth/enums"
import { useStaffLookup } from "@/modules/shared/staff/queries"
import type { Staff } from "@/modules/shared/staff/types"

const DOCTOR = "referral.doctor_id"
const SECOND_DOCTOR = "referral.second_doctor_id"
const STAFF = "referral.referred_by_staff_id"
const SELF_BUTTON = "referral_self"
const SECOND_BUTTON = "referral_second"

/**
 * One line of the section: its label in the label column, `children` from the input column to
 * the end of the row (an error line under them).
 */
function Row({
  label,
  htmlFor,
  invalid,
  children,
}: {
  label: string
  htmlFor: string
  invalid?: boolean
  children: React.ReactNode
}) {
  return (
    <Field
      data-invalid={invalid}
      className="col-span-full grid grid-cols-subgrid items-start gap-x-1 gap-y-0.5"
    >
      <FieldLabel htmlFor={htmlFor} className={sideLabelClass}>
        {label}
      </FieldLabel>
      <div className="col-start-2 col-end-[-1] flex min-w-0 flex-col gap-0.5">
        {children}
      </div>
    </Field>
  )
}

/** A doctor as a bill names it (`InvoiceReferralResource`), or as the lookup found it. */
type DoctorChoice = Pick<Doctor, "id" | "code" | "name" | "degree"> &
  Partial<Pick<Doctor, "address" | "phone">>

/**
 * Who sent the patient, laid out like the legacy desktop form: labels beside the inputs. Doctors
 * and staff are looked up; only their ids are sent, the other details are shown for checking.
 *
 * - Self marks a self referral (pressed while on): it clears and locks the referring doctor and
 *   closes the second doctor, both of which the backend rejects on a self referral; Second Ref.
 *   stays disabled until Self is pressed again.
 * - New Doctor (with `canAddDoctor`) adds a doctor missing from the search; it is then found by
 *   its code or name, in either doctor's fields.
 * - Second Ref. shows or hides the second doctor, one line of code and name. Hiding it also
 *   empties it, so a second doctor picked and then hidden is never saved; showing it again starts
 *   empty.
 *
 * `initial` is the bill's referral the form starts from (Referral Change); `showStaff` false
 * leaves out the marketing staff, which Referral Change does not change.
 */
export function InvoiceReferralFields({
  initial = null,
  showStaff = true,
  canAddDoctor = false,
}: {
  initial?: InvoiceReferral | null
  showStaff?: boolean
  canAddDoctor?: boolean
} = {}) {
  const { control, getValues, setValue, clearErrors } =
    useFormContext<InvoiceValues>()
  const isSelfReferral = useWatch({
    control,
    name: "referral.is_self_referral",
  })
  const [showSecond, setShowSecond] = useState(
    () =>
      getValues(SECOND_DOCTOR) !== undefined &&
      !getValues("referral.is_self_referral")
  )

  function toggleSelf() {
    const next = !isSelfReferral
    // The doctor fields remount (cleared) at once, so the focus can go back to Self.
    flushSync(() => {
      setValue("referral.is_self_referral", next, { shouldDirty: true })
      if (next) {
        setValue(DOCTOR, undefined, { shouldDirty: true })
        clearErrors(DOCTOR)
        // No second doctor on a self referral either: closed and emptied, like Second Ref. does.
        removeSecond()
      }
    })
    document.getElementById(SELF_BUTTON)?.focus()
  }

  function addSecond() {
    flushSync(() => setShowSecond(true))
    document.getElementById(SECOND_DOCTOR)?.focus()
  }

  /** Hides the second doctor and empties it: a hidden second doctor is never sent. */
  function removeSecond() {
    setValue(SECOND_DOCTOR, undefined, { shouldDirty: true })
    clearErrors(SECOND_DOCTOR)
    setShowSecond(false)
  }

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1.5">
      <DoctorFields
        // Remounting clears the typed code and name when self referral is toggled.
        key={isSelfReferral ? "self" : "doctor"}
        name={DOCTOR}
        title="Referred doctor"
        disabled={isSelfReferral}
        initial={doctorChoice(initial?.doctor)}
        actions={
          <>
            <Button
              id={SELF_BUTTON}
              type="button"
              size="sm"
              variant={isSelfReferral ? "default" : "outline"}
              aria-pressed={isSelfReferral}
              onClick={toggleSelf}
            >
              Self
            </Button>
            {canAddDoctor ? <AddDoctorButton /> : null}
            <Button
              id={SECOND_BUTTON}
              type="button"
              size="sm"
              variant={showSecond ? "default" : "outline"}
              aria-expanded={showSecond}
              disabled={isSelfReferral}
              onClick={showSecond ? removeSecond : addSecond}
            >
              Second Ref.
            </Button>
          </>
        }
      />
      {showSecond ? (
        <DoctorFields
          name={SECOND_DOCTOR}
          title="Second referred doctor"
          initial={doctorChoice(initial?.second_doctor)}
          singleLine
        />
      ) : null}
      {showStaff ? <StaffFields inline /> : null}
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
 * A referring doctor picked on the bill, as lines of the referral section: the code (with
 * `actions` after it), the name, then the picked doctor's degree and address. `singleLine` puts
 * a short code and a long name on one "Second doctor" line instead, without the details. Code and
 * name both search; picking fills the rest read-only. `initial` is the doctor the field starts
 * with, shown while the field still holds its id (a toggle of self referral clears it).
 */
export function DoctorFields({
  name,
  title,
  disabled = false,
  initial = null,
  actions,
  singleLine = false,
}: {
  name: typeof DOCTOR | typeof SECOND_DOCTOR
  title: string
  disabled?: boolean
  initial?: DoctorChoice | null
  /** Buttons after the code (Self, New Doctor, Second Ref.). */
  actions?: React.ReactNode
  singleLine?: boolean
}) {
  const { control } = useFormContext<InvoiceValues>()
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

  const codeInput = (
    <AutocompleteInput
      {...listProps}
      id={name}
      ref={inputRef}
      className="w-24 shrink-0"
      value={code}
      onValueChange={(text) =>
        edit({ code: text, name: selected ? "" : doctorName })
      }
      onBlur={onBlur}
      aria-label={singleLine ? "Doctor code" : undefined}
      aria-invalid={fieldState.invalid}
    />
  )
  const nameInput = (
    <AutocompleteInput
      {...listProps}
      id={nameId}
      className={singleLine ? "flex-1" : undefined}
      value={doctorName}
      onValueChange={(text) => edit({ code: selected ? "" : code, name: text })}
      aria-label={singleLine ? "Doctor name" : undefined}
      aria-invalid={fieldState.invalid}
    />
  )

  if (singleLine) {
    return (
      <div
        role="group"
        aria-label={title}
        className="col-span-full grid grid-cols-subgrid"
      >
        <Row label="Second doctor" htmlFor={name} invalid={fieldState.invalid}>
          <div className="flex gap-1">
            {codeInput}
            {nameInput}
          </div>
          <FieldError errors={[fieldState.error]} />
        </Row>
      </div>
    )
  }

  return (
    <div
      role="group"
      aria-label={title}
      className="col-span-full grid grid-cols-subgrid gap-y-1.5"
    >
      <Row label="Doctor code" htmlFor={name} invalid={fieldState.invalid}>
        <div className="flex flex-wrap items-center gap-1">
          {codeInput}
          {actions}
        </div>
        <FieldError errors={[fieldState.error]} />
      </Row>
      <Row label="Doctor name" htmlFor={nameId}>
        {nameInput}
      </Row>
      <div className="col-span-full grid grid-cols-subgrid items-center gap-x-1">
        <FieldLabel htmlFor={`${name}.degree`} className={sideLabelClass}>
          Degree
        </FieldLabel>
        <ReadonlyInput id={`${name}.degree`} value={selected?.degree} />
        <FieldLabel
          htmlFor={`${name}.address`}
          className={cn(sideLabelClass, "pl-2")}
        >
          Address
        </FieldLabel>
        <ReadonlyInput id={`${name}.address`} value={selected?.address} />
      </div>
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
  inline = false,
}: {
  name?: string
  title?: string
  /** Adds the red asterisk; the server decides. */
  required?: boolean
  initial?: Staff | null
  /**
   * One "Staff Name(Marketing)" line of the referral section (code, name), instead of its own
   * box with the designation.
   */
  inline?: boolean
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

  if (inline) {
    return (
      <Row
        label="Staff Name(Marketing)"
        htmlFor={name}
        invalid={fieldState.invalid}
      >
        <div role="group" aria-label={title} className="flex gap-1">
          <AutocompleteInput
            {...listProps}
            id={name}
            ref={inputRef}
            className="w-24 shrink-0"
            value={code}
            onValueChange={(text) =>
              edit({ code: text, name: selected ? "" : staffName })
            }
            onBlur={onBlur}
            aria-label="Employee code"
            aria-invalid={fieldState.invalid}
          />
          <AutocompleteInput
            {...listProps}
            id={nameId}
            className="flex-1"
            value={staffName}
            onValueChange={(text) =>
              edit({ code: selected ? "" : code, name: text })
            }
            aria-label="Employee name"
            aria-invalid={fieldState.invalid}
          />
        </div>
        <FieldError errors={[fieldState.error]} />
      </Row>
    )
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
