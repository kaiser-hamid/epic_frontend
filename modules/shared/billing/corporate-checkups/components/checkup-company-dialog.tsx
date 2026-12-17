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
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { corporateCheckupErrorMessages } from "@/modules/shared/billing/corporate-checkups/error-messages"
import {
  useCreateCheckupCompany,
  useUpdateCheckupCompany,
} from "@/modules/shared/billing/corporate-checkups/queries"
import {
  checkupCompanyList,
  checkupCompanyValues,
} from "@/modules/shared/billing/corporate-checkups/schemas"
import type { CheckupCompany } from "@/modules/shared/billing/corporate-checkups/types"
import {
  discountReferenceSchema,
  emptyDiscountReference,
  type DiscountReferenceValues,
} from "@/modules/shared/billing/discount-references/schemas"
import { CorporateScope } from "@/modules/shared/billing/enums"

const schema = discountReferenceSchema(checkupCompanyList)

const newCompany: DiscountReferenceValues = {
  ...emptyDiscountReference,
  scope: CorporateScope.PreHealthCheckup,
}

/**
 * Add or edit a company (`record` null = add). It is a corporates list entry, so it also shows on
 * Discount Beneficiaries > Corporates; "Engaged for" says whether its employees also get the
 * Corporate Patient discount on general bills. The backend generates the code on save. Mount it
 * with a `key` per record.
 */
export function CheckupCompanyDialog({
  record,
  open,
  onOpenChange,
}: {
  record: CheckupCompany | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createCompany = useCreateCheckupCompany()
  const updateCompany = useUpdateCheckupCompany()
  const mutation = record ? updateCompany : createCompany
  const defaultValues = record ? checkupCompanyValues(record) : newCompany
  const form = useForm<DiscountReferenceValues>({
    resolver: zodResolver(schema),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error, corporateCheckupErrorMessages))
    }
  }

  function onSubmit(values: DiscountReferenceValues) {
    if (record) {
      updateCompany.mutate(
        { id: record.id, values },
        {
          onSuccess: (saved) => {
            toast.success(`Saved: ${saved.code} · ${saved.name}`)
            onOpenChange(false)
          },
          onError: onFailed,
        }
      )
      return
    }
    createCompany.mutate(values, {
      onSuccess: (saved) => {
        toast.success(`Added: ${saved.code} · ${saved.name}`)
        form.reset(newCompany)
        onOpenChange(false)
      },
      onError: onFailed,
    })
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
                {record ? `Edit ${record.code}` : "New company"}
              </DialogTitle>
            </DialogHeader>

            {record ? (
              <Field>
                <FieldLabel htmlFor="checkup_company_code">Code</FieldLabel>
                <ReadonlyInput id="checkup_company_code" value={record.code} />
              </Field>
            ) : null}
            <TextControl name="name" label="Company name" required />
            <EnumControl
              name="scope"
              label="Engaged for"
              required
              labels={checkupCompanyList.scopes ?? {}}
              description="With the discount too, its employees also get the Corporate Patient discount on general bills."
            />
            <TextControl
              name="address"
              label="Address"
              description="Printed as the patient's address on checkup bills."
            />
            <TextControl name="phone" label="Phone" />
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
