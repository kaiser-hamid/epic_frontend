"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import { CheckboxControl, TextControl } from "@/components/form-controls"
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
import { sampleTypeErrorMessages } from "@/modules/shared/test-catalog/sample-types/error-messages"
import {
  useCreateSampleType,
  useUpdateSampleType,
} from "@/modules/shared/test-catalog/sample-types/queries"
import {
  emptySampleType,
  sampleTypeSchema,
  sampleTypeValues,
  type SampleTypeOutput,
  type SampleTypeValues,
} from "@/modules/shared/test-catalog/sample-types/schemas"
import type { SampleType } from "@/modules/shared/test-catalog/sample-types/types"

/**
 * Add or edit a sample type (`sampleType` null = add). The code is generated on add (`S0001`) and
 * shown read-only on edit. Mount it with a `key` per record. A backdrop click does not close it.
 */
export function SampleTypeDialog({
  sampleType,
  open,
  onOpenChange,
}: {
  sampleType: SampleType | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createSampleType = useCreateSampleType()
  const updateSampleType = useUpdateSampleType()
  const mutation = sampleType ? updateSampleType : createSampleType
  const defaultValues = sampleType
    ? sampleTypeValues(sampleType)
    : emptySampleType
  const form = useForm<SampleTypeValues, unknown, SampleTypeOutput>({
    resolver: zodResolver(sampleTypeSchema),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: SampleType) {
    toast.success(
      `${sampleType ? "Saved" : "Added"}: ${saved.code} · ${saved.name}`
    )
    form.reset(emptySampleType)
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error, sampleTypeErrorMessages))
    }
  }

  function onSubmit(values: SampleTypeOutput) {
    if (sampleType) {
      updateSampleType.mutate(
        { id: sampleType.id, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    } else {
      createSampleType.mutate(values, {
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
      <DialogContent onInteractOutside={(event) => event.preventDefault()}>
        <FormProvider {...form}>
          <Form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <DialogTitle>
                {sampleType ? `Edit ${sampleType.code}` : "Add sample type"}
              </DialogTitle>
              <DialogDescription>
                Exams of different sample types never share a tube.
              </DialogDescription>
            </DialogHeader>

            {sampleType ? (
              <Field>
                <FieldLabel htmlFor="sample_type_code">Code</FieldLabel>
                <ReadonlyInput id="sample_type_code" value={sampleType.code} />
              </Field>
            ) : null}
            <TextControl
              name="name"
              label="Name"
              required
              description={
                sampleType ? undefined : "Its code (S0001…) is generated."
              }
            />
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
