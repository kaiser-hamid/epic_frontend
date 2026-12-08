"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  CheckboxControl,
  EnumControl,
  TextControl,
} from "@/components/form-controls"
import { ReadonlyInput } from "@/components/readonly-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import {
  useCreateDepartment,
  useUpdateDepartment,
} from "@/modules/shared/test-catalog/departments/queries"
import {
  departmentSchema,
  departmentValues,
  emptyDepartment,
  type DepartmentOutput,
  type DepartmentValues,
} from "@/modules/shared/test-catalog/departments/schemas"
import type { Department } from "@/modules/shared/test-catalog/departments/types"
import {
  departmentKindLabels,
  testTypeLabels,
} from "@/modules/shared/test-catalog/enums"

/**
 * Add or edit a department (`department` null = add). The code and numbering code are typed on
 * add and shown read-only on edit, as they never change. Once the department has test items, its test type and
 * kind are fixed too. Mount it with a `key` per department so the form starts from its values. A
 * backdrop click does not close it.
 */
export function DepartmentDialog({
  department,
  open,
  onOpenChange,
}: {
  department: Department | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createDepartment = useCreateDepartment()
  const updateDepartment = useUpdateDepartment()
  const mutation = department ? updateDepartment : createDepartment
  const defaultValues = department
    ? departmentValues(department)
    : emptyDepartment
  const form = useForm<DepartmentValues, unknown, DepartmentOutput>({
    resolver: zodResolver(departmentSchema),
    defaultValues,
  })
  const settingsFixed = (department?.test_items_count ?? 0) > 0

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: Department) {
    toast.success(
      `${department ? "Saved" : "Added"}: ${saved.code} · ${saved.name}`
    )
    form.reset(emptyDepartment)
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error))
    }
  }

  function onSubmit(values: DepartmentOutput) {
    if (department) {
      updateDepartment.mutate(
        { id: department.id, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    } else {
      createDepartment.mutate(values, {
        onSuccess: onSaved,
        onError: onFailed,
      })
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
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FormProvider {...form}>
          <Form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <DialogTitle>
                {department ? `Edit ${department.code}` : "Add department"}
              </DialogTitle>
            </DialogHeader>

            {department ? (
              <>
                <Field>
                  <FieldLabel htmlFor="department_code">Code</FieldLabel>
                  <ReadonlyInput id="department_code" value={department.code} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="department_numbering_code">
                    Numbering code
                  </FieldLabel>
                  <ReadonlyInput
                    id="department_numbering_code"
                    value={department.numbering_code}
                  />
                </Field>
              </>
            ) : (
              <>
                <TextControl name="code" label="Code" required />
                <TextControl
                  name="numbering_code"
                  label="Numbering code"
                  required
                  description="Two letters that start its exam codes, e.g. BC → BC001."
                />
              </>
            )}
            <TextControl name="name" label="Name" required />
            <EnumControl
              name="test_type"
              label="Test type"
              required
              labels={testTypeLabels}
              placeholder="Select the test type"
              disabled={settingsFixed}
            />
            <EnumControl
              name="kind"
              label="Kind"
              required
              labels={departmentKindLabels}
              disabled={settingsFixed}
              description="Process: its items open the test type's record (e.g. a Blood Bank case). Charge: billed only."
            />
            {settingsFixed ? (
              <FieldDescription>
                The department has test items, so its test type and kind cannot
                change.
              </FieldDescription>
            ) : null}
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
