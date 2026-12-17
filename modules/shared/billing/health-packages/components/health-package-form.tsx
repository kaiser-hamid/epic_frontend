"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import {
  Controller,
  FormProvider,
  useForm,
  useFormContext,
  type UseFormSetError,
} from "react-hook-form"
import { toast } from "sonner"

import { PageHeaderSkeleton } from "@/components/detail-skeleton"
import { Form } from "@/components/form"
import { ConfirmDialog } from "@/components/confirm-dialog"
import {
  EnumControl,
  NumberControl,
  TextControl,
} from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { errorMessage, hasErrorCode } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import {
  HealthPackageExamsSection,
  HealthPackageVacuetteSection,
  usePackageVacuette,
  type PackageVacuette,
} from "@/modules/shared/billing/health-packages/components/health-package-items"
import { HealthPackagePricePanel } from "@/modules/shared/billing/health-packages/components/health-package-price-panel"
import {
  HealthPackageErrorCode,
  healthPackageErrorMessages,
} from "@/modules/shared/billing/health-packages/error-messages"
import {
  useCreateHealthPackage,
  useUpdateHealthPackage,
} from "@/modules/shared/billing/health-packages/queries"
import {
  emptyHealthPackage,
  healthPackageFormField,
  healthPackageSchema,
  healthPackageValues,
  isVacuetteCurrent,
  type HealthPackageOutput,
  type HealthPackageValues,
} from "@/modules/shared/billing/health-packages/schemas"
import {
  healthPackageGenderLabels,
  type HealthPackage,
} from "@/modules/shared/billing/health-packages/types"

export const healthPackageListHref = "/marketing/health-packages"

/** Active / inactive as a switch (the `is_active` field of a package-shaped form). */
export function PackageStatusControl() {
  const { control } = useFormContext<Pick<HealthPackageValues, "is_active">>()

  return (
    <Controller
      name="is_active"
      control={control}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor="is_active">Status</FieldLabel>
          <div className="flex h-9 items-center gap-2">
            <Switch
              id="is_active"
              ref={field.ref}
              checked={field.value}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
            />
            <span className="text-sm">
              {field.value ? "Active" : "Inactive"}
            </span>
          </div>
        </Field>
      )}
    />
  )
}

/**
 * The package's fields in the order they are filled: name, who it is for, delivery and status in
 * one row, then the exams, then (by Add Vacuette) their needle and tubes.
 */
function HealthPackageFields({ vacuette }: { vacuette: PackageVacuette }) {
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <FieldGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
        <TextControl name="name" label="Package name" required />
        <EnumControl
          name="gender"
          label="For"
          required
          labels={healthPackageGenderLabels}
        />
        <NumberControl
          name="delivery_hours"
          label="Delivery"
          unit="hours"
          required
          max={720}
        />
        <PackageStatusControl />
      </FieldGroup>
      <HealthPackageExamsSection />
      <HealthPackageVacuetteSection vacuette={vacuette} />
    </div>
  )
}

/** The page's two columns: the fields, and the price panel beside them (under them on small screens). */
export const PACKAGE_FORM_LAYOUT_CLASS =
  "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"

/** Backend field errors onto the form (an item's onto the exams); anything else as a toast. */
function showFailure(
  error: Error,
  setError: UseFormSetError<HealthPackageValues>
) {
  const setFormError: UseFormSetError<HealthPackageValues> = (
    name,
    fieldError,
    options
  ) => setError(healthPackageFormField(name), fieldError, options)
  if (!applyServerErrors(error, setFormError)) {
    toast.error(errorMessage(error, healthPackageErrorMessages))
  }
}

type SaveCallbacks = { onError: (error: Error) => void }

/**
 * The form both pages share. Save first checks the vacuette: while the exams changed since Add
 * Vacuette last ran (or it never ran), nothing is sent and a dialog offers Add Vacuette, after
 * which the user checks the total and saves again. The backend's `COLLECTION_ITEMS_MISMATCH`
 * opens the same dialog.
 */
function HealthPackageForm({
  defaultValues,
  ...props
}: {
  defaultValues: HealthPackageValues
} & HealthPackageFormBodyProps) {
  const form = useForm<HealthPackageValues, unknown, HealthPackageOutput>({
    resolver: zodResolver(healthPackageSchema),
    defaultValues,
  })

  return (
    <FormProvider {...form}>
      <HealthPackageFormBody {...props} />
    </FormProvider>
  )
}

type HealthPackageFormBodyProps = {
  submitLabel: string
  save: (values: HealthPackageOutput, callbacks: SaveCallbacks) => void
  pending: boolean
  done: boolean
}

function HealthPackageFormBody({
  submitLabel,
  save,
  pending,
  done,
}: HealthPackageFormBodyProps) {
  const form = useFormContext<
    HealthPackageValues,
    unknown,
    HealthPackageOutput
  >()
  const vacuette = usePackageVacuette()
  const [vacuetteMismatch, setVacuetteMismatch] = useState(false)

  function onSubmit(values: HealthPackageOutput) {
    // Not while Add Vacuette is still changing the items (Enter in a field submits too).
    if (pending || done || vacuette.pending) {
      return
    }
    if (!isVacuetteCurrent(values)) {
      setVacuetteMismatch(true)
      return
    }
    save(values, {
      onError: (error) => {
        if (
          hasErrorCode(error, HealthPackageErrorCode.CollectionItemsMismatch)
        ) {
          setVacuetteMismatch(true)
          return
        }
        showFailure(error, form.setError)
      },
    })
  }

  return (
    <>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className={PACKAGE_FORM_LAYOUT_CLASS}
      >
        <HealthPackageFields vacuette={vacuette} />
        <HealthPackagePricePanel>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Button
              type="submit"
              size="lg"
              disabled={pending || done || vacuette.pending}
            >
              {pending ? <Spinner /> : null}
              {submitLabel}
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href={healthPackageListHref}>Cancel</Link>
            </Button>
          </div>
        </HealthPackagePricePanel>
      </Form>
      <ConfirmDialog
        open={vacuetteMismatch}
        onOpenChange={setVacuetteMismatch}
        title="Add the vacuette first?"
        description="The needles and tubes on this package don't match its exams, so it was not saved. Add Vacuette puts on the ones they need; check the total, then save."
        confirmLabel="Add Vacuette"
        pending={vacuette.pending}
        onConfirm={() => vacuette.add(() => setVacuetteMismatch(false))}
      />
    </>
  )
}

/**
 * Starts the page over once it is left after a save. Next keeps a page's state when it is left
 * (`cacheComponents`), so without this the next visit would show the saved form with Save
 * disabled. Hiding the page runs this effect's cleanup, which bumps the round: the page's form
 * remounts with fresh values, a fresh mutation and (new package) a fresh idempotency key.
 */
export function useStartOverAfterSave() {
  const [round, setRound] = useState(0)
  const startOver = useCallback(() => setRound((current) => current + 1), [])
  return { round, startOver }
}

export function useStartOverOnLeave(done: boolean, startOver: () => void) {
  useEffect(() => {
    if (!done) {
      return
    }
    return startOver
  }, [done, startOver])
}

/**
 * New health package. One idempotency key per form, so a resubmission returns the package
 * already saved. On success the list opens; coming back gives an empty form.
 */
export function CreateHealthPackageForm() {
  const { round, startOver } = useStartOverAfterSave()
  return <CreateHealthPackageRound key={round} startOver={startOver} />
}

function CreateHealthPackageRound({ startOver }: { startOver: () => void }) {
  const router = useRouter()
  const createHealthPackage = useCreateHealthPackage()
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  useStartOverOnLeave(createHealthPackage.isSuccess, startOver)

  return (
    <HealthPackageForm
      defaultValues={emptyHealthPackage}
      submitLabel="Add package"
      pending={createHealthPackage.isPending}
      done={createHealthPackage.isSuccess}
      save={(values, { onError }) =>
        createHealthPackage.mutate(
          { values, idempotencyKey },
          {
            onSuccess: (saved) => {
              toast.success(`Added: ${saved.name}`)
              router.push(healthPackageListHref)
            },
            onError,
          }
        )
      }
    />
  )
}

/**
 * Same form as a new package. Every Save sends every field (PUT); the backend writes and audits
 * only what changed. Bills already issued keep what they were billed with. On success the list
 * opens; coming back starts from the package as saved.
 */
export function EditHealthPackageForm({ record }: { record: HealthPackage }) {
  const { round, startOver } = useStartOverAfterSave()
  return (
    <EditHealthPackageRound key={round} record={record} startOver={startOver} />
  )
}

function EditHealthPackageRound({
  record,
  startOver,
}: {
  record: HealthPackage
  startOver: () => void
}) {
  const router = useRouter()
  const updateHealthPackage = useUpdateHealthPackage()
  useStartOverOnLeave(updateHealthPackage.isSuccess, startOver)

  return (
    <HealthPackageForm
      defaultValues={healthPackageValues(record)}
      submitLabel="Save"
      pending={updateHealthPackage.isPending}
      done={updateHealthPackage.isSuccess}
      save={(values, { onError }) =>
        updateHealthPackage.mutate(
          { id: record.id, values },
          {
            onSuccess: (saved) => {
              toast.success(`Saved: ${saved.name}`)
              router.push(healthPackageListHref)
            },
            onError,
          }
        )
      }
    />
  )
}

export function FieldSkeleton({
  label,
  className,
}: {
  label: string
  className?: string
}) {
  return (
    <Field className={className}>
      <FieldLabel>{label}</FieldLabel>
      <Skeleton className="h-9 w-full" />
    </Field>
  )
}

/** The Edit package page while the package loads, laid out like the form. */
export function HealthPackageFormSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton />
      <div className={PACKAGE_FORM_LAYOUT_CLASS}>
        <div className="flex flex-col gap-8">
          <FieldGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
            <FieldSkeleton label="Package name" />
            <FieldSkeleton label="For" />
            <FieldSkeleton label="Delivery" />
            <FieldSkeleton label="Status" />
          </FieldGroup>
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <div className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-4">
          <FieldSkeleton label="Patient pays" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
    </div>
  )
}
