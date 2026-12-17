"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import { CheckboxControl, DecimalControl } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { useUpdateDiscountPolicy } from "@/modules/shared/billing/discount-policies/queries"
import {
  discountGroups,
  discountPolicySchema,
  discountPolicyValues,
  type DiscountPolicyValues,
} from "@/modules/shared/billing/discount-policies/schemas"
import type { DiscountPolicy } from "@/modules/shared/billing/discount-policies/types"
import { discountGroupLabels } from "@/modules/shared/test-catalog/enums"

/**
 * Edit a Marketing > Discount Policies row: its rate per discount group and its status, nothing
 * else. The title shows the patient type and the policy. A custom policy's rates stay locked (it
 * has none); General Patient (`is_default`) stays active. Mount it with a `key` per policy. A
 * backdrop click does not close it.
 */
export function DiscountPolicyDialog({
  policy,
  open,
  onOpenChange,
}: {
  policy: DiscountPolicy
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const updatePolicy = useUpdateDiscountPolicy()
  const defaultValues = discountPolicyValues(policy)
  const form = useForm<DiscountPolicyValues>({
    resolver: zodResolver(discountPolicySchema),
    defaultValues,
  })
  const ratesError = form.formState.errors.rates?.message

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSubmit(values: DiscountPolicyValues) {
    updatePolicy.mutate(
      { policy, values },
      {
        onSuccess: (saved) => {
          toast.success(`Saved: ${saved.name}`)
          onOpenChange(false)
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
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (updatePolicy.isPending) {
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
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FormProvider {...form}>
          <Form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <p className="text-sm text-muted-foreground">
                {policy.patient_type.label}
              </p>
              <DialogTitle>{policy.name}</DialogTitle>
            </DialogHeader>

            <FieldSet>
              <FieldLegend variant="label">Discount rates</FieldLegend>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                {discountGroups.map((group) => (
                  <DecimalControl
                    key={group}
                    name={`rates.${group}`}
                    label={discountGroupLabels[group]}
                    unit="%"
                    max={100}
                    emptyAsNull
                    refuseAboveMax
                    disabled={policy.is_custom}
                  />
                ))}
              </div>
              {ratesError ? (
                <FieldError errors={[{ message: ratesError }]} />
              ) : null}
            </FieldSet>

            <CheckboxControl
              name="is_active"
              label="Active"
              disabled={policy.is_default}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={updatePolicy.isPending}
                onClick={close}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updatePolicy.isPending}>
                {updatePolicy.isPending ? <Spinner /> : null}
                Save
              </Button>
            </DialogFooter>
          </Form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
