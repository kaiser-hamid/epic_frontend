"use client"

import { useState } from "react"
import { flushSync } from "react-dom"
import { useFormContext, useFormState, useWatch } from "react-hook-form"

import { focusNextField } from "@/components/form"
import { FieldError, FieldLabel } from "@/components/ui/field"
import {
  AgeControl,
  DateControl,
  EnumControl,
  labelGridClass,
  sideLabelClass,
  TextControl,
} from "@/components/form-controls"
import { LinkedRecord, PhoneLookupControl } from "@/components/phone-lookup"
import { cn } from "@/lib/utils"
import {
  emptyNewPatient,
  patientFormValues,
  type InvoiceValues,
} from "@/modules/shared/billing/invoices/schemas"
import {
  bloodGroupLabels,
  genderLabels,
  maritalStatusLabels,
  patientTitleLabels,
} from "@/modules/shared/patient/enums"
import { usePatientPhoneLookup } from "@/modules/shared/patient/queries"
import type { Patient } from "@/modules/shared/patient/types"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { useCan } from "@/modules/shared/rbac/use-can"
import { formatPatientAge } from "@/modules/shared/patient/format"

const PHONE = "patient.phone"

function describePatient(patient: Patient) {
  return {
    title: `${patient.patient_no} · ${patient.name}`,
    detail: [
      formatPatientAge(patient),
      patient.gender ? genderLabels[patient.gender] : null,
      patient.blood_group ? bloodGroupLabels[patient.blood_group] : null,
    ]
      .filter(Boolean)
      .join(" · "),
  }
}

/**
 * Contact no first: Enter looks up the patients registered with it (one phone may serve a
 * whole family) and lists them under the field, "New patient" first. A picked patient fills
 * the section read-only and is sent as `patient_id`; otherwise the fields register a new
 * patient.
 */
export function InvoicePatientFields() {
  const { control, getValues, setValue, clearErrors, getFieldState } =
    useFormContext<InvoiceValues>()
  const patientId = useWatch({ control, name: "patient_id" })
  const formState = useFormState({ control, name: "patient_id" })
  // Finding a returning patient needs the patient search; without it Enter just moves on.
  const canLookup = useCan(SharedPermission.PatientView)
  const [search, setSearch] = useState("")
  const lookup = usePatientPhoneLookup(search)
  const [linked, setLinked] = useState<Patient | null>(null)
  const isLinked = patientId !== undefined
  const patientIdError = getFieldState("patient_id", formState).error

  /** Fills the section from a picked patient, or empties it for a new one; rendered at once. */
  function link(patient: Patient | null) {
    flushSync(() => {
      setLinked(patient)
      setValue("patient_id", patient?.id)
      setValue(
        "patient",
        patient
          ? patientFormValues(patient)
          : { ...emptyNewPatient, phone: getValues(PHONE) }
      )
      clearErrors(["patient_id", "patient"])
    })
  }

  function pick(patient: Patient | null) {
    link(patient)
    // On to the new patient's fields, or past the section a picked patient locked.
    const phoneInput = document.getElementById(PHONE)
    if (phoneInput) {
      focusNextField(phoneInput)
    }
  }

  function unlink() {
    link(null)
    document.getElementById(PHONE)?.focus()
  }

  return (
    // Labels beside the inputs, right-aligned in three label columns (the legacy desktop layout).
    <div
      className={cn(
        labelGridClass,
        // Room for the three age boxes, then the date, then the shorter selects.
        "grid-cols-[auto_minmax(8rem,1.4fr)_auto_minmax(7rem,1.2fr)_auto_minmax(5rem,1fr)]"
      )}
    >
      <PhoneLookupControl
        name={PHONE}
        labelPosition="start"
        // "Change" beside the linked patient frees the number again.
        disabled={isLinked}
        searchEnabled={canLookup}
        onSearch={(phone) =>
          phone === search ? void lookup.refetch() : setSearch(phone)
        }
        matches={lookup.data}
        loading={lookup.isFetching && !lookup.data}
        error={lookup.isError}
        noun="patient"
        describe={describePatient}
        onPick={pick}
      />
      <div className="col-span-4 flex flex-col gap-1">
        {isLinked ? (
          <LinkedRecord
            recordNo={linked?.patient_no ?? `#${patientId}`}
            kind="Returning patient"
            onUnlink={unlink}
          />
        ) : null}
        <FieldError errors={[patientIdError]} />
      </div>

      {/* "Patient": the title and the name on one line, as one labelled row. */}
      <div className="col-span-6 grid grid-cols-subgrid items-start gap-x-1">
        <FieldLabel htmlFor="patient.name" className={sideLabelClass}>
          Patient
        </FieldLabel>
        <div className="col-start-2 col-end-[-1] flex min-w-0 gap-1">
          <EnumControl
            name="patient.title"
            label="Title"
            hideLabel
            labels={patientTitleLabels}
            optional
            className="w-24 shrink-0"
            disabled={isLinked}
          />
          <TextControl
            name="patient.name"
            label="Name"
            hideLabel
            className="min-w-0 flex-1"
            disabled={isLinked}
          />
        </div>
      </div>
      <TextControl
        name="patient.address"
        label="Address"
        labelPosition="start"
        className="col-span-6"
        disabled={isLinked}
      />

      <AgeControl
        labelPosition="start"
        names={{
          years: "patient.age_years",
          months: "patient.age_months",
          days: "patient.age_days",
        }}
        dobName="patient.date_of_birth"
        disabled={isLinked}
      />
      <DateControl
        name="patient.date_of_birth"
        label="DOB"
        labelPosition="start"
        ageNames={{
          years: "patient.age_years",
          months: "patient.age_months",
          days: "patient.age_days",
        }}
        disabled={isLinked}
      />
      <EnumControl
        name="patient.gender"
        label="Gender"
        labelPosition="start"
        labels={genderLabels}
        optional
        disabled={isLinked}
      />

      <EnumControl
        name="patient.marital_status"
        label="Marital st."
        labelPosition="start"
        labels={maritalStatusLabels}
        optional
        disabled={isLinked}
      />
      <EnumControl
        name="patient.blood_group"
        label="Blood group"
        labelPosition="start"
        labels={bloodGroupLabels}
        optional
        disabled={isLinked}
      />
      <TextControl
        name="patient.national_id"
        label="National ID"
        labelPosition="start"
        disabled={isLinked}
      />
    </div>
  )
}
