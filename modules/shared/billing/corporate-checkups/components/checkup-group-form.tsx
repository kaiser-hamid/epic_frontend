"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import {
  FormProvider,
  useForm,
  useFormContext,
  type UseFormSetError,
} from "react-hook-form"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { PageHeaderSkeleton } from "@/components/detail-skeleton"
import { Form } from "@/components/form"
import { NumberControl, TextControl } from "@/components/form-controls"
import { PageHeader } from "@/components/page-header"
import { QueryError } from "@/components/query-error"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { FieldGroup } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { ErrorCode, errorMessage, hasErrorCode } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import {
  getCheckupGroupCollectionItems,
  quoteCheckupGroup,
} from "@/modules/shared/billing/corporate-checkups/api"
import { corporateCheckupErrorMessages } from "@/modules/shared/billing/corporate-checkups/error-messages"
import {
  checkupCompanyKeys,
  useCheckupCompany,
  useCheckupGroup,
  useCreateCheckupGroup,
  useUpdateCheckupGroup,
} from "@/modules/shared/billing/corporate-checkups/queries"
import {
  checkupGroupSchema,
  checkupGroupValues,
  emptyCheckupGroup,
  type CheckupGroupOutput,
  type CheckupGroupValues,
} from "@/modules/shared/billing/corporate-checkups/schemas"
import { checkupCompanyGroupsHref } from "@/modules/shared/billing/corporate-checkups/routes"
import type { CheckupGroup } from "@/modules/shared/billing/corporate-checkups/types"
import {
  FieldSkeleton,
  PACKAGE_FORM_LAYOUT_CLASS,
  PackageStatusControl,
  useStartOverAfterSave,
  useStartOverOnLeave,
} from "@/modules/shared/billing/health-packages/components/health-package-form"
import {
  HealthPackageExamsSection,
  HealthPackageVacuetteSection,
  usePackageVacuette,
} from "@/modules/shared/billing/health-packages/components/health-package-items"
import { HealthPackagePricePanel } from "@/modules/shared/billing/health-packages/components/health-package-price-panel"
import { HealthPackageErrorCode } from "@/modules/shared/billing/health-packages/error-messages"
import {
  PackageEndpointsProvider,
  type PackageEndpoints,
} from "@/modules/shared/billing/health-packages/package-endpoints"
import { isVacuetteCurrent } from "@/modules/shared/billing/health-packages/schemas"
import { useBreadcrumbLabel } from "@/modules/shared/layout/breadcrumbs"

/** The group form's totals and Add Vacuette come from the corporate checkup routes. */
const checkupGroupEndpoints: PackageEndpoints = {
  key: checkupCompanyKeys.groupQuotes(),
  quote: quoteCheckupGroup,
  collectionItems: getCheckupGroupCollectionItems,
}

const FIELDS_CLASS =
  "grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)]"

/** Backend field errors onto the form (an item's onto the exams); anything else as a toast. */
function showFailure(
  error: Error,
  setError: UseFormSetError<CheckupGroupValues>
) {
  const setFormError: UseFormSetError<CheckupGroupValues> = (
    name,
    fieldError,
    options
  ) =>
    setError(
      name.startsWith("items") ? "exams" : (name as keyof CheckupGroupValues),
      fieldError,
      options
    )
  if (!applyServerErrors(error, setFormError)) {
    toast.error(errorMessage(error, corporateCheckupErrorMessages))
  }
}

type SaveCallbacks = { onError: (error: Error) => void }

type GroupFormProps = {
  companyId: number
  defaultValues: CheckupGroupValues
  submitLabel: string
  save: (values: CheckupGroupOutput, callbacks: SaveCallbacks) => void
  pending: boolean
  done: boolean
}

/**
 * The form both pages share, laid out like the health package form: name, delivery and status,
 * the exams, then (by Add Vacuette) their needle and tubes; the price panel beside them. Save asks
 * for Add Vacuette first while the exams changed since it last ran, as does the backend's
 * `COLLECTION_ITEMS_MISMATCH`.
 */
function CheckupGroupForm({
  defaultValues,
  ...props
}: Omit<GroupFormProps, "defaultValues"> & {
  defaultValues: CheckupGroupValues
}) {
  const form = useForm<CheckupGroupValues, unknown, CheckupGroupOutput>({
    resolver: zodResolver(checkupGroupSchema),
    defaultValues,
  })

  return (
    <PackageEndpointsProvider endpoints={checkupGroupEndpoints}>
      <FormProvider {...form}>
        <CheckupGroupFormBody {...props} />
      </FormProvider>
    </PackageEndpointsProvider>
  )
}

function CheckupGroupFormBody({
  companyId,
  submitLabel,
  save,
  pending,
  done,
}: Omit<GroupFormProps, "defaultValues">) {
  const form = useFormContext<CheckupGroupValues, unknown, CheckupGroupOutput>()
  const vacuette = usePackageVacuette()
  const [vacuetteMismatch, setVacuetteMismatch] = useState(false)

  function onSubmit(values: CheckupGroupOutput) {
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
        <div className="flex min-w-0 flex-col gap-8">
          <FieldGroup className={FIELDS_CLASS}>
            <TextControl name="name" label="Group name" required />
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
        <HealthPackagePricePanel priceLabel="Company pays">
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
              <Link href={checkupCompanyGroupsHref(companyId)}>Cancel</Link>
            </Button>
          </div>
        </HealthPackagePricePanel>
      </Form>
      <ConfirmDialog
        open={vacuetteMismatch}
        onOpenChange={setVacuetteMismatch}
        title="Add the vacuette first?"
        description="The needles and tubes on this group don't match its exams, so it was not saved. Add Vacuette puts on the ones they need; check the total, then save."
        confirmLabel="Add Vacuette"
        pending={vacuette.pending}
        onConfirm={() => vacuette.add(() => setVacuetteMismatch(false))}
      />
    </>
  )
}

/** The group pages while the company (and group) load, laid out like the form. */
function CheckupGroupFormSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton />
      <div className={PACKAGE_FORM_LAYOUT_CLASS}>
        <div className="flex flex-col gap-8">
          <FieldGroup className={FIELDS_CLASS}>
            <FieldSkeleton label="Group name" />
            <FieldSkeleton label="Delivery" />
            <FieldSkeleton label="Status" />
          </FieldGroup>
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <div className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-4">
          <FieldSkeleton label="Company pays" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
    </div>
  )
}

function NotFound({ what }: { what: string }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{what} not found</EmptyTitle>
        <EmptyDescription>
          It may have been removed, or the link is wrong.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

/**
 * New exam group for a company. One idempotency key per form, so a resubmission returns the group
 * already saved. On success the company's groups open; coming back gives an empty form.
 */
export function CreateCheckupGroupView({ companyId }: { companyId: number }) {
  const company = useCheckupCompany(companyId)
  const { round, startOver } = useStartOverAfterSave()
  useBreadcrumbLabel(String(companyId), company.data?.name)

  if (company.isPending) {
    return <CheckupGroupFormSkeleton />
  }
  if (company.isError) {
    return hasErrorCode(company.error, ErrorCode.NotFound) ? (
      <NotFound what="Company" />
    ) : (
      <QueryError error={company.error} onRetry={() => company.refetch()} />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="New exam group"
        description={`${company.data.name}: pick the exams, then press Add Vacuette for their needles and tubes. The price is what the company is billed per employee.`}
      />
      <CreateCheckupGroupRound
        key={round}
        companyId={companyId}
        startOver={startOver}
      />
    </div>
  )
}

function CreateCheckupGroupRound({
  companyId,
  startOver,
}: {
  companyId: number
  startOver: () => void
}) {
  const router = useRouter()
  const createGroup = useCreateCheckupGroup()
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  useStartOverOnLeave(createGroup.isSuccess, startOver)

  return (
    <CheckupGroupForm
      companyId={companyId}
      defaultValues={emptyCheckupGroup}
      submitLabel="Add group"
      pending={createGroup.isPending}
      done={createGroup.isSuccess}
      save={(values, { onError }) =>
        createGroup.mutate(
          { companyId, values, idempotencyKey },
          {
            onSuccess: (saved) => {
              toast.success(`Added: ${saved.name}`)
              router.push(checkupCompanyGroupsHref(companyId))
            },
            onError,
          }
        )
      }
    />
  )
}

/**
 * Edit a company's exam group. Every Save sends every field (PUT); the backend writes and audits
 * only what changed. Bills already issued keep what they were billed with.
 */
export function EditCheckupGroupView({
  companyId,
  groupId,
}: {
  companyId: number
  groupId: number
}) {
  const company = useCheckupCompany(companyId)
  const group = useCheckupGroup(companyId, groupId)
  const { round, startOver } = useStartOverAfterSave()
  useBreadcrumbLabel(String(companyId), company.data?.name)
  useBreadcrumbLabel(String(groupId), group.data?.name)

  if (company.isPending || group.isPending) {
    return <CheckupGroupFormSkeleton />
  }
  const failed = company.error ?? group.error
  if (failed) {
    return hasErrorCode(failed, ErrorCode.NotFound) ? (
      <NotFound what={company.isError ? "Company" : "Exam group"} />
    ) : (
      <QueryError
        error={failed}
        onRetry={() => {
          void company.refetch()
          void group.refetch()
        }}
      />
    )
  }
  if (!company.data || !group.data) {
    return <CheckupGroupFormSkeleton />
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Edit exam group"
        description={`${company.data.name} · ${group.data.name}`}
      />
      <EditCheckupGroupRound
        key={`${group.data.id}-${round}`}
        record={group.data}
        startOver={startOver}
      />
    </div>
  )
}

function EditCheckupGroupRound({
  record,
  startOver,
}: {
  record: CheckupGroup
  startOver: () => void
}) {
  const router = useRouter()
  const updateGroup = useUpdateCheckupGroup()
  useStartOverOnLeave(updateGroup.isSuccess, startOver)

  return (
    <CheckupGroupForm
      companyId={record.corporate_id}
      defaultValues={checkupGroupValues(record)}
      submitLabel="Save"
      pending={updateGroup.isPending}
      done={updateGroup.isSuccess}
      save={(values, { onError }) =>
        updateGroup.mutate(
          { companyId: record.corporate_id, id: record.id, values },
          {
            onSuccess: (saved) => {
              toast.success(`Saved: ${saved.name}`)
              router.push(checkupCompanyGroupsHref(record.corporate_id))
            },
            onError,
          }
        )
      }
    />
  )
}
