"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { FormProvider, useForm, type UseFormSetError } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  CheckboxControl,
  DateControl,
  EnumControl,
  MobileControl,
  NumberControl,
  TextControl,
} from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { corporateCheckupErrorMessages } from "@/modules/shared/billing/corporate-checkups/error-messages"
import {
  useCreateCorporateEmployee,
  useUpdateCorporateEmployee,
} from "@/modules/shared/billing/corporate-checkups/queries"
import {
  corporateEmployeeFormField,
  corporateEmployeeSchema,
  corporateEmployeeValues,
  emptyCorporateEmployee,
  type CorporateEmployeeValues,
} from "@/modules/shared/billing/corporate-checkups/schemas"
import type {
  CheckupGroup,
  CorporateEmployee,
} from "@/modules/shared/billing/corporate-checkups/types"
import { bloodGroupLabels, genderLabels } from "@/modules/shared/patient/enums"

/** The groups an employee may be given: the active ones, plus the one they have now. */
function groupLabels(
  groups: readonly CheckupGroup[],
  record: CorporateEmployee | null
): Record<string, string> {
  const labels: Record<string, string> = {}
  for (const group of groups) {
    if (group.is_active || group.id === record?.group.id) {
      labels[String(group.id)] = group.is_active
        ? group.name
        : `${group.name} (inactive)`
    }
  }
  return labels
}

/**
 * Add or edit an employee of a company (`record` null = add): who they are (their patient details
 * on the checkup bill, with the company's address) and their exam group. Age and date of birth
 * fill each other. One idempotency key per opened dialog, so a resubmission returns the employee
 * already added. Mount it with a `key` per record. A backdrop click does not close it.
 */
export function CorporateEmployeeDialog({
  companyId,
  groups,
  record,
  open,
  onOpenChange,
}: {
  companyId: number
  groups: readonly CheckupGroup[]
  record: CorporateEmployee | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createEmployee = useCreateCorporateEmployee()
  const updateEmployee = useUpdateCorporateEmployee()
  const mutation = record ? updateEmployee : createEmployee
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const defaultValues = record
    ? corporateEmployeeValues(record)
    : emptyCorporateEmployee
  const form = useForm<CorporateEmployeeValues>({
    resolver: zodResolver(corporateEmployeeSchema),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: CorporateEmployee) {
    toast.success(
      `${record ? "Saved" : "Added"}: ${saved.employee_code} · ${saved.name}`
    )
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    const setFormError: UseFormSetError<CorporateEmployeeValues> = (
      name,
      fieldError,
      options
    ) => form.setError(corporateEmployeeFormField(name), fieldError, options)
    if (!applyServerErrors(error, setFormError)) {
      toast.error(errorMessage(error, corporateCheckupErrorMessages))
    }
  }

  function onSubmit(values: CorporateEmployeeValues) {
    if (record) {
      updateEmployee.mutate(
        { companyId, id: record.id, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    } else {
      createEmployee.mutate(
        { companyId, values, idempotencyKey },
        { onSuccess: onSaved, onError: onFailed }
      )
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (mutation.isPending) {
          return
        }
        if (next) {
          onOpenChange(true)
        } else {
          close()
        }
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="sm:max-w-2xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FormProvider {...form}>
          <Form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <DialogTitle>
                {record ? `Edit ${record.employee_code}` : "Add employee"}
              </DialogTitle>
            </DialogHeader>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextControl name="employee_code" label="Employee ID" required />
              <TextControl name="name" label="Name" required />
              <MobileControl name="phone" label="Phone" required />
              <EnumControl
                name="gender"
                label="Gender"
                required
                labels={genderLabels}
                placeholder="Select the gender"
              />
              <NumberControl
                name="age_years"
                label="Age"
                unit="years"
                required
                max={150}
                dobName="date_of_birth"
              />
              <DateControl
                name="date_of_birth"
                label="Date of birth"
                ageNames={{ years: "age_years" }}
              />
              <TextControl name="designation" label="Designation" required />
              <EnumControl
                name="group_id"
                label="Exam group"
                required
                labels={groupLabels(groups, record)}
                placeholder="Select the exam group"
              />
              <EnumControl
                name="blood_group"
                label="Blood group"
                labels={bloodGroupLabels}
                optional
                placeholder="Not known"
              />
              <TextControl name="national_id" label="NID" />
            </div>
            <CheckboxControl name="is_active" label="Active" />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={close}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? <Spinner /> : null}
                Save
              </Button>
            </DialogFooter>
          </Form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
