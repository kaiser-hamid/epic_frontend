"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useMemo } from "react"
import { FormProvider, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import { EnumControl } from "@/components/form-controls"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import {
  ReportType,
  reportTypeLabels,
} from "@/modules/shared/test-catalog/enums"
import {
  optionLabels,
  ReadonlyField,
  SettingsButtons,
  SettingsSection,
} from "@/modules/shared/test-catalog/test-item-settings/components/settings-section"
import { testItemSettingsErrorMessages } from "@/modules/shared/test-catalog/test-item-settings/error-messages"
import {
  useReportGroupOptions,
  useSampleTypeOptions,
  useUpdateSampleReport,
} from "@/modules/shared/test-catalog/test-item-settings/queries"
import {
  sampleReportSchema,
  sampleReportValues,
  type SampleReportValues,
} from "@/modules/shared/test-catalog/test-item-settings/schemas"
import type { TestItemSettings } from "@/modules/shared/test-catalog/test-item-settings/types"

/**
 * Sample & Report (legacy "Exam" tab): the sample type, and how the report is paged. A Group
 * Report shares one page with the bill's other exams of its report group; a panel's sample
 * collections all print on the panel's page. The counts follow the saved sample collections.
 */
export function SampleReportTab({
  settings,
  canUpdate,
}: {
  settings: TestItemSettings
  canUpdate: boolean
}) {
  const form = useForm<SampleReportValues>({
    resolver: zodResolver(sampleReportSchema),
    defaultValues: sampleReportValues(settings),
  })
  const reportType = useWatch({ control: form.control, name: "report_type" })
  const sampleTypes = useSampleTypeOptions()
  const reportGroups = useReportGroupOptions()
  const update = useUpdateSampleReport()
  const { sample_type, report_group } = settings.sample_report
  const sampleTypeLabels = useMemo(
    () =>
      optionLabels(
        sampleTypes.data,
        sample_type,
        (option) => `${option.code} · ${option.name}`
      ),
    [sampleTypes.data, sample_type]
  )
  const reportGroupLabels = useMemo(
    () =>
      optionLabels(reportGroups.data, report_group, (option) => option.name),
    [reportGroups.data, report_group]
  )

  function onSubmit(values: SampleReportValues) {
    update.mutate(
      { id: settings.id, values },
      {
        onSuccess: (saved) => {
          form.reset(sampleReportValues(saved))
          toast.success(`${saved.code}: Sample & Report saved`)
        },
        onError: (error) => {
          if (!applyServerErrors(error, form.setError)) {
            toast.error(errorMessage(error, testItemSettingsErrorMessages))
          }
        },
      }
    )
  }

  return (
    <FormProvider {...form}>
      <Form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <SettingsSection
          title="Sample & Report"
          description="Exams of different sample types never share a tube. Group Report exams of one bill and group print on one page."
        >
          <EnumControl
            name="sample_type_id"
            label="Sample type"
            optional
            searchable
            labels={sampleTypeLabels}
            placeholder={sampleTypes.isPending ? "Loading…" : "No sample type"}
            disabled={!canUpdate}
          />
          <EnumControl
            name="report_type"
            label="Report"
            required
            labels={reportTypeLabels}
            disabled={!canUpdate}
          />
          {reportType === ReportType.Group ? (
            <EnumControl
              name="report_group_id"
              label="Report group"
              required
              searchable
              labels={reportGroupLabels}
              placeholder={
                reportGroups.isPending ? "Loading…" : "Select the report group"
              }
              disabled={!canUpdate}
            />
          ) : null}
          <ReadonlyField
            id="sample_collections"
            label="Sample collections"
            value={String(settings.counts.sample_collections)}
            className="sm:col-start-1"
          />
          <ReadonlyField
            id="labels"
            label="Labels"
            value={String(settings.counts.labels)}
          />
        </SettingsSection>
        {canUpdate ? (
          <SettingsButtons
            pending={update.isPending}
            dirty={form.formState.isDirty}
            onDiscard={() => form.reset(sampleReportValues(settings))}
          />
        ) : null}
      </Form>
    </FormProvider>
  )
}
