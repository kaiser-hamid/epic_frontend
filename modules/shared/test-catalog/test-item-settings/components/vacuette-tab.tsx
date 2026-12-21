"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useMemo } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form } from "@/components/form"
import { CheckboxControl, EnumControl } from "@/components/form-controls"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { errorMessage } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { needleRequirementLabels } from "@/modules/shared/test-catalog/enums"
import {
  optionLabels,
  ReadonlyField,
  SettingsButtons,
  SettingsSection,
} from "@/modules/shared/test-catalog/test-item-settings/components/settings-section"
import { testItemSettingsErrorMessages } from "@/modules/shared/test-catalog/test-item-settings/error-messages"
import {
  useCollectionTimeOptions,
  useUpdateVacuette,
} from "@/modules/shared/test-catalog/test-item-settings/queries"
import {
  vacuetteSchema,
  vacuetteValues,
  type VacuetteValues,
} from "@/modules/shared/test-catalog/test-item-settings/schemas"
import type { TestItemSettings } from "@/modules/shared/test-catalog/test-item-settings/types"
import { useContainerOptions } from "@/modules/shared/test-catalog/test-items/queries"

/** What one adult order of the exam puts on a bill, as saved. */
function VacuettePreview({ settings }: { settings: TestItemSettings }) {
  const { needles, containers } = settings.preview
  const parts = [
    ...(needles > 0 ? [`${needles} × needle`] : []),
    ...containers.map(
      (container) =>
        `${container.quantity} × ${container.name} (${container.code})`
    ),
  ]

  return (
    <ReadonlyField
      id="vacuette_preview"
      label="One order adds"
      value={parts.length > 0 ? parts.join(" · ") : "No needle or tube"}
      className="col-span-full"
    />
  )
}

/**
 * Vacuette & Needle (legacy "Default Service" tab): the tube, the needle and the collection
 * time. Exams of one bill share a needle per collection time, and a tube per collection time,
 * department, container and sample type, unless collected in their own tube. A panel is tubed
 * by its sample collections; its own tube and separate needle still apply to each of them.
 */
export function VacuetteTab({
  settings,
  canUpdate,
}: {
  settings: TestItemSettings
  canUpdate: boolean
}) {
  const form = useForm<VacuetteValues>({
    resolver: zodResolver(vacuetteSchema),
    defaultValues: vacuetteValues(settings),
  })
  const containers = useContainerOptions()
  const collectionTimes = useCollectionTimeOptions()
  const update = useUpdateVacuette()
  const { container, collection_time } = settings.vacuette
  const containerLabels = useMemo(
    () =>
      optionLabels(
        containers.data,
        container,
        (option) => `${option.name} (${option.code})`
      ),
    [containers.data, container]
  )
  const collectionTimeLabels = useMemo(
    () =>
      optionLabels(collectionTimes.data, collection_time, (option) =>
        option.minutes_after === null
          ? option.name
          : `${option.name} (${option.minutes_after} min)`
      ),
    [collectionTimes.data, collection_time]
  )

  function onSubmit(values: VacuetteValues) {
    update.mutate(
      { id: settings.id, values },
      {
        onSuccess: (saved) => {
          form.reset(vacuetteValues(saved))
          toast.success(`${saved.code}: Vacuette & Needle saved`)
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
        {settings.is_panel ? (
          <Alert>
            <AlertDescription>
              This exam is a panel: its tubes come from its sample collections,
              so the container and collection time here are not used. Own tube
              and a separate needle still apply to each sample collection.
            </AlertDescription>
          </Alert>
        ) : null}
        <SettingsSection
          title="Vacuette & Needle"
          description="A bill's exams share a needle per collection time, and a tube per collection time, department, container and sample type."
        >
          <EnumControl
            name="container_item_id"
            label="Container"
            optional
            searchable
            labels={containerLabels}
            placeholder={containers.isPending ? "Loading…" : "No container"}
            disabled={!canUpdate}
          />
          <EnumControl
            name="needle"
            label="Needle"
            required
            labels={needleRequirementLabels}
            disabled={!canUpdate}
          />
          <EnumControl
            name="collection_time_id"
            label="Collection time"
            optional
            labels={collectionTimeLabels}
            placeholder={collectionTimes.isPending ? "Loading…" : "First draw"}
            disabled={!canUpdate}
          />
          <CheckboxControl
            name="collect_individually"
            label="Collect in its own tube"
            disabled={!canUpdate}
            className="col-span-full"
          />
          <ReadonlyField
            id="collection_times"
            label="Collection times"
            value={String(settings.counts.collection_times)}
          />
          <VacuettePreview settings={settings} />
        </SettingsSection>
        {canUpdate ? (
          <SettingsButtons
            pending={update.isPending}
            dirty={form.formState.isDirty}
            onDiscard={() => form.reset(vacuetteValues(settings))}
          />
        ) : null}
      </Form>
    </FormProvider>
  )
}
