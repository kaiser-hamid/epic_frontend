"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { PlusIcon } from "lucide-react"
import { useMemo, useState, type FormEvent } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  EnumControl,
  MobileControl,
  TextControl,
} from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import {
  useCreateDoctor,
  useDoctorDepartments,
} from "@/modules/shared/doctor/queries"
import {
  emptyNewDoctor,
  newDoctorSchema,
  type NewDoctorValues,
} from "@/modules/shared/doctor/schemas"

/**
 * "Add Doctor" button and its form, for a referring doctor missing from the search. The doctor
 * is saved before the dialog closes, so it can be searched for straight away; no field of the
 * surrounding form is filled. A backdrop click does not close it; Esc and Cancel do.
 */
export function AddDoctorButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <PlusIcon data-icon="inline-start" />
        Add Doctor
      </Button>
      <AddDoctorDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

export function AddDoctorDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createDoctor = useCreateDoctor()
  const departments = useDoctorDepartments(open)
  const form = useForm<NewDoctorValues>({
    resolver: zodResolver(newDoctorSchema),
    defaultValues: emptyNewDoctor,
  })

  const departmentLabels = useMemo(
    () =>
      Object.fromEntries(
        (departments.data ?? []).map((department) => [
          String(department.id),
          `${department.title} (${department.numbering_code})`,
        ])
      ),
    [departments.data]
  )

  function close() {
    form.reset(emptyNewDoctor)
    onOpenChange(false)
  }

  function onSubmit(values: NewDoctorValues) {
    createDoctor.mutate(values, {
      onSuccess: (doctor) => {
        toast.success(`Doctor added: ${doctor.code} · ${doctor.name}`)
        close()
      },
      onError: (error) => {
        if (!applyServerErrors(error, form.setError)) {
          toast.error(errorMessage(error))
        }
      },
    })
  }

  // The dialog sits inside the bill form in the React tree, and React bubbles a portal's
  // submit to it: stop it here so saving a doctor never submits the bill.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.stopPropagation()
    void form.handleSubmit(onSubmit)(event)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (createDoctor.isPending) {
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
        // Clicking the backdrop must not close it; Esc and Cancel still do.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FormProvider {...form}>
          <Form onSubmit={submit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Add doctor</DialogTitle>
              <DialogDescription>
                The doctor code is generated from the department.
              </DialogDescription>
            </DialogHeader>

            <EnumControl
              name="department_id"
              label="Department"
              required
              searchable
              labels={departmentLabels}
              placeholder={
                departments.isPending ? "Loading…" : "Select a department"
              }
              disabled={departments.isError}
              description={
                departments.isError
                  ? "Departments could not be loaded. Close and try again."
                  : undefined
              }
            />
            <TextControl name="name" label="Doctor name" required />
            <TextControl name="degree" label="Degree" required />
            <TextControl name="address" label="Address" />
            <MobileControl name="phone" label="Contact no" />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={createDoctor.isPending}
                onClick={close}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createDoctor.isPending}>
                {createDoctor.isPending ? <Spinner /> : null}
                Save
              </Button>
            </DialogFooter>
          </Form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
