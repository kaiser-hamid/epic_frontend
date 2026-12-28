"use client"

import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { LabSampleStatus } from "@/modules/lab/enums"
import { CollectionTab } from "@/modules/lab/samples/components/collection-tab"
import { LabLabelPrinter } from "@/modules/lab/samples/components/lab-label-printer"
import { LabSampleListTable } from "@/modules/lab/samples/components/lab-sample-list-table"

const tabs = ["collection", "not_collected", "collected"] as const
type Tab = (typeof tabs)[number]

/** Collection | Not Collected | Collected. The tab and the loaded bill are kept in the URL. */
export function SampleCollectionScreen() {
  const [state, setState] = useQueryStates(
    {
      tab: parseAsStringLiteral(tabs).withDefault("collection"),
      invoice: parseAsString,
    },
    { history: "replace" }
  )

  return (
    <LabLabelPrinter>
      <Tabs
        value={state.tab}
        onValueChange={(value) => {
          const tab = tabs.find((option): option is Tab => option === value)
          if (tab) {
            setState({ tab })
          }
        }}
      >
        <TabsList>
          <TabsTrigger value="collection">Collection</TabsTrigger>
          <TabsTrigger value="not_collected">Not Collected</TabsTrigger>
          <TabsTrigger value="collected">Collected</TabsTrigger>
        </TabsList>
        <TabsContent value="collection">
          <CollectionTab
            invoiceNo={state.invoice}
            onInvoiceChange={(invoice) => setState({ invoice })}
          />
        </TabsContent>
        <TabsContent value="not_collected">
          <LabSampleListTable
            status={LabSampleStatus.NotCollected}
            onOpenInvoice={(invoice) =>
              setState({ tab: "collection", invoice })
            }
          />
        </TabsContent>
        <TabsContent value="collected">
          <LabSampleListTable status={LabSampleStatus.Collected} />
        </TabsContent>
      </Tabs>
    </LabLabelPrinter>
  )
}
