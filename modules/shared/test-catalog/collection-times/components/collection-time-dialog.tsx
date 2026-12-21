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
  useCreateCollectionTime,
  useUpdateCollectionTime,
} from "@/modules/shared/test-catalog/collection-times/queries"
import {
  collectionTimeSchema,
  collectionTimeValues,
  emptyCollectionTime,
  MAX_MINUTES_AFTER,
  type CollectionTimeOutput,
  type CollectionTimeValues,
} from "@/modules/shared/test-catalog/collection-times/schemas"
import type { CollectionTime } from "@/modules/shared/test-catalog/collection-times/types"

/**
 * Add or edit a collection time (`collectionTime` null = add). Mount it with a `key` per record.
 * A backdrop click does not close it.
 */
export function CollectionTimeDialog({
  collectionTime,
  open,
  onOpenChange,
}: {
  collectionTime: CollectionTime | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const createCollectionTime = useCreateCollectionTime()
  const updateCollectionTime = useUpdateCollectionTime()
  const mutation = collectionTime ? updateCollectionTime : createCollectionTime
  const defaultValues = collectionTime
    ? collectionTimeValues(collectionTime)
    : emptyCollectionTime
  const form = useForm<CollectionTimeValues, unknown, CollectionTimeOutput>({
    resolver: zodResolver(collectionTimeSchema),
    defaultValues,
  })

  function close() {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  function onSaved(saved: CollectionTime) {
    toast.success(`${collectionTime ? "Saved" : "Added"}: ${saved.name}`)
    form.reset(emptyCollectionTime)
    onOpenChange(false)
  }

  function onFailed(error: Error) {
    if (!applyServerErrors(error, form.setError)) {
      toast.error(errorMessage(error))
    }
  }

  function onSubmit(values: CollectionTimeOutput) {
    if (collectionTime) {
      updateCollectionTime.mutate(
        { id: collectionTime.id, values },
        { onSuccess: onSaved, onError: onFailed }
      )
    } else {
      createCollectionTime.mutate(values, {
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
                {collectionTime
                  ? `Edit ${collectionTime.name}`
                  : "Add collection time"}
              </DialogTitle>
              <DialogDescription>
                A later draw. The first draw needs none; each collection time of
                a bill takes its own needle.
              </DialogDescription>
            </DialogHeader>

            <TextControl
              name="name"
              label="Name"
              required
              placeholder="2 hrs after 75 gm glucose"
            />
            <NumberControl
              name="minutes_after"
              label="Due after the first draw"
              unit="min"
              max={MAX_MINUTES_AFTER}
              description="A guide for the phlebotomist; it blocks nothing."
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
