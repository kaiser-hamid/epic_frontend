"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  AgeControl,
  DateControl,
  EnumControl,
  MobileControl,
  TextControl,
} from "@/components/form-controls"
import { ReadonlyInput } from "@/components/readonly-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import {
  bloodGroupLabels,
  genderLabels,
  maritalStatusLabels,
  patientTitleLabels,
} from "@/modules/shared/patient/enums"
import { useUpdatePatient } from "@/modules/shared/patient/queries"
import {
  patientDetailsSchema,
  patientDetailsValues,
  type PatientDetailsValues,
} from "@/modules/shared/patient/schemas"
import type { Patient } from "@/modules/shared/patient/types"

const AGE_NAMES = {
  years: "age_years",
  months: "age_months",
  days: "age_days",
} as const

/**
 * Patient Demography's edit: the patient's details, the patient no shown read-only (it never
 * changes). Age and date of birth fill each other; the server keeps them consistent. Saving
 * changes the patient record only: a later print of an earlier bill shows the new details.
 */
export function PatientEditDialog({
  patient,
  onOpenChange,
}: {
  /** The patient being edited; null closes the dialog. */
  patient: Patient | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={patient !== null} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-2xl"
        // A click outside must not drop the edits; Cancel or Escape closes it.
        onInteractOutside={(event) => event.preventDefault()}
      >
        {patient ? (
          <PatientEditForm
            key={patient.id}
            patient={patient}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function PatientEditForm({
  patient,
  onDone,
}: {
  patient: Patient
  onDone: () => void
}) {
  const update = useUpdatePatient()
  const form = useForm<PatientDetailsValues>({
    resolver: zodResolver(patientDetailsSchema),
    defaultValues: patientDetailsValues(patient),
  })

  function onSubmit(values: PatientDetailsValues) {
    update.mutate(
      { id: patient.id, values },
      {
        onSuccess: (saved) => {
          toast.success(`Patient ${saved.patient_no} updated`)
          onDone()
        },
        onError: (error) => {
          if (!applyServerErrors(error, form.setError)) {
            toast.error(errorMessage(error))
          }
        },
      }
    )
  }

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <DialogHeader>
          <DialogTitle>Edit patient</DialogTitle>
          <DialogDescription>
            Changes the patient&apos;s details everywhere, earlier invoices
            included.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-6">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="patient_no">Patient no</FieldLabel>
            <ReadonlyInput id="patient_no" value={patient.patient_no} />
          </Field>
          <EnumControl
            name="title"
            label="Title"
            labels={patientTitleLabels}
            optional
            className="sm:col-span-1"
          />
          <TextControl
            name="name"
            label="Name"
            required
            className="sm:col-span-3"
          />
          <TextControl
            name="address"
            label="Address"
            className="sm:col-span-6"
          />
          <AgeControl
            required
            names={AGE_NAMES}
            dobName="date_of_birth"
            className="sm:col-span-3"
          />
          <DateControl
            name="date_of_birth"
            label="Date of birth"
            ageNames={AGE_NAMES}
            className="sm:col-span-3"
          />
          <EnumControl
            name="gender"
            label="Gender"
            labels={genderLabels}
            optional
            className="sm:col-span-2"
          />
          <EnumControl
            name="marital_status"
            label="Marital status"
            labels={maritalStatusLabels}
            optional
            className="sm:col-span-2"
          />
          <EnumControl
            name="blood_group"
            label="Blood group"
            labels={bloodGroupLabels}
            optional
            className="sm:col-span-2"
          />
          <MobileControl name="phone" label="Phone" className="sm:col-span-3" />
          <TextControl
            name="national_id"
            label="National ID"
            className="sm:col-span-3"
          />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={update.isPending}
            onClick={onDone}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? <Spinner /> : null}
            Save
          </Button>
        </DialogFooter>
      </Form>
    </FormProvider>
  )
}
