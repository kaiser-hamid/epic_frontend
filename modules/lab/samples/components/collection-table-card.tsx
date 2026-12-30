import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/**
 * One of the Collection tab's two side-by-side tables: a card of the height it is given, whose
 * table scrolls under a fixed header (put `collectionTableHeader` on the `TableHeader`). Rows are as
 * tight as the bill form's (`density-compact`), 32px each in both tables, more
 * when a cell wraps.
 */
export function CollectionTableCard({
  title,
  actions,
  children,
}: {
  title: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card size="sm" className="h-[60svh] min-h-64 min-w-0 lg:h-full lg:min-h-0">
      <CardHeader className="items-center">
        <CardTitle>{title}</CardTitle>
        {actions ? (
          <CardAction className="flex gap-2">{actions}</CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col">
        <div className="flex density-compact min-h-0 flex-1 flex-col overflow-hidden rounded-lg border **:data-[slot=table-cell]:h-8 *:data-[slot=table-container]:min-h-0 *:data-[slot=table-container]:flex-1 *:data-[slot=table-container]:overflow-y-auto max-[1799px]:**:data-[slot=table]:text-xs">
          {children}
        </div>
      </CardContent>
    </Card>
  )
}

export const collectionTableHeader = "sticky top-0 z-10 bg-card"
