"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import {
  CheckboxControl,
  NumberControl,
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
  useCreateReportGroup,
  useUpdateReportGroup,
} from "@/modules/shared/test-catalog/report-groups/queries"
import {
  emptyReportGroup,
  reportGroupSchema,
  reportGroupValues,
  type ReportGroupOutput,
  type ReportGroupValues,
} from "@/modules/shared/test-catalog/report-groups/schemas"
import type { ReportGroup } from "@/modules/shared/test-catalog/report-groups/types"

/**
 * Add or edit a report group (`reportGroup` null = add). Mount it with a `key` per record. A
 * backdrop click does not close it.
 */
export function ReportGroupDialog({
  reportGroup,
  open,
  onOpenChange,
}: {
  reportGroup: ReportGroup | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createReportGroup = useCreateReportGroup()
  const updateReportGroup = useUpdateReportGroup()
  const mutation = reportGroup ? updateReportGroup : createReportGroup
  const defaultValues = reportGroup
    ? reportGroupValues(reportGroup)
    : emptyReportGroup
  const form = useForm<ReportGroupValues, unknown, ReportGroupOutput>({
    resolver: zodResolver(reportGroupSchema),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: ReportGroup) {
    toast.success(`${reportGroup ? "Saved" : "Added"}: ${saved.name}`)
    form.reset(emptyReportGroup)
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error))
    }
  }

  function onSubmit(values: ReportGroupOutput) {
    if (reportGroup) {
      updateReportGroup.mutate(
        { id: reportGroup.id, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    } else {
      createReportGroup.mutate(values, {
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
                {reportGroup ? `Edit ${reportGroup.name}` : "Add report group"}
              </DialogTitle>
              <DialogDescription>
                A bill&apos;s Group Report exams of one group print on one
                report page.
              </DialogDescription>
            </DialogHeader>

            <TextControl name="name" label="Name" required />
            <TextControl
              name="report_header"
              label="Report header"
              placeholder="BIOCHEMISTRY REPORT"
            />
            <NumberControl
              name="sort_order"
              label="Sort order"
              required
              max={999}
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
