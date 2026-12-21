"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  CheckboxControl,
  DecimalControl,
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
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { consumableErrorMessages } from "@/modules/shared/test-catalog/consumables/error-messages"
import {
  useConsumableReservedCodeOptions,
  useCreateConsumable,
  useUpdateConsumable,
} from "@/modules/shared/test-catalog/consumables/queries"
import {
  consumableSchema,
  consumableValues,
  emptyConsumable,
  type ConsumableOutput,
  type ConsumableValues,
} from "@/modules/shared/test-catalog/consumables/schemas"
import type { ConsumableRecord } from "@/modules/shared/test-catalog/consumables/types"
import {
  ConsumableRole,
  consumableRoleLabels,
} from "@/modules/shared/test-catalog/enums"

function ReadonlyField({
  id,
  label,
  value,
}: {
  id: string
  label: string
  value: string
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <ReadonlyInput id={id} value={value} />
    </Field>
  )
}

/**
 * "Use a reserved code" and, once ticked, the type's free reserved codes (`NDL100`…). Unticked,
 * the backend generates the code. Unticking or picking another type clears the chosen code, as it
 * belongs to one type's prefix. A container has no reserved codes: its code is always generated
 * (`C0001`), so picking that type unticks the box and hides it.
 */
function ReservedCodeFields() {
  const { setValue, clearErrors } = useFormContext<ConsumableValues>()
  const useReservedCode = useWatch<ConsumableValues, "use_reserved_code">({
    name: "use_reserved_code",
  })
  const role = useWatch<ConsumableValues, "consumable_role">({
    name: "consumable_role",
  })
  const options = useConsumableReservedCodeOptions(role, useReservedCode)
  const codeLabels = useMemo(
    () =>
      Object.fromEntries(
        (options.data ?? []).map((option) => [option.code, option.code])
      ),
    [options.data]
  )
  const shownRole = useRef(role)

  useEffect(() => {
    if (shownRole.current !== role) {
      shownRole.current = role
      setValue("code", "")
      if (role === ConsumableRole.Container) {
        setValue("use_reserved_code", false)
        clearErrors("code")
      }
    }
  }, [role, setValue, clearErrors])

  function placeholder(): string {
    if (role === "") {
      return "Select the type first"
    }
    if (options.isPending) {
      return "Loading…"
    }
    return options.data?.length ? "Select the code" : "No reserved code left"
  }

  if (role === ConsumableRole.Container) {
    return null
  }

  return (
    <>
      <CheckboxControl
        name="use_reserved_code"
        label="Use a reserved code"
        onCheckedChange={(checked) => {
          if (!checked) {
            setValue("code", "")
            clearErrors("code")
          }
        }}
      />
      {useReservedCode ? (
        <EnumControl
          name="code"
          label="Code"
          required
          searchable
          labels={codeLabels}
          placeholder={placeholder()}
          disabled={role === ""}
        />
      ) : null}
    </>
  )
}

/**
 * Add or edit a consumable: a needle, tube or container (`record` null = add). The backend files
 * it under Service Charges, never discounted, and codes it from its type (`C0001`, `NDL011`) unless a free
 * reserved code is picked; on edit the code and type are read-only. One idempotency key per Add
 * form, so a resubmission returns the item already saved. Mount it with a `key` per record. A
 * backdrop click does not close it.
 */
export function ConsumableDialog({
  record,
  open,
  onOpenChange,
}: {
  record: ConsumableRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createConsumable = useCreateConsumable()
  const updateConsumable = useUpdateConsumable()
  const mutation = record ? updateConsumable : createConsumable
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const defaultValues = record ? consumableValues(record) : emptyConsumable
  const form = useForm<ConsumableValues, unknown, ConsumableOutput>({
    resolver: zodResolver(consumableSchema),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: ConsumableRecord) {
    toast.success(
      `${record ? "Saved" : "Added"}: ${saved.code} · ${saved.name}`
    )
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error, consumableErrorMessages))
    }
  }

  function onSubmit(values: ConsumableOutput) {
    if (record) {
      updateConsumable.mutate(
        { id: record.id, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    } else {
      createConsumable.mutate(
        { values, idempotencyKey },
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
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FormProvider {...form}>
          <Form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <DialogTitle>
                {record ? `Edit ${record.code}` : "Add consumable"}
              </DialogTitle>
            </DialogHeader>

            {record ? (
              <div className="grid grid-cols-2 gap-4">
                <ReadonlyField
                  id="consumable_code"
                  label="Code"
                  value={record.code}
                />
                <ReadonlyField
                  id="consumable_role"
                  label="Type"
                  value={consumableRoleLabels[record.consumable_role]}
                />
              </div>
            ) : (
              <EnumControl
                name="consumable_role"
                label="Type"
                required
                labels={consumableRoleLabels}
                placeholder="Select the type"
              />
            )}
            <TextControl name="name" label="Name" required />
            <DecimalControl name="rate" label="Rate" required unit="Tk" />
            <CheckboxControl name="is_active" label="Active" />
            {record ? null : <ReservedCodeFields />}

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
