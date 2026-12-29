import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { BarcodeLabelList } from "@/modules/shared/printing/barcode-labels/components/barcode-label-list"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Barcode & Label" }

export default function BarcodeLabelsPage() {
  return (
    <RequirePermission permission={SharedPermission.BarcodeLabelView}>
      <PageHeader
        title="Barcode & Label"
        description="The GoDEX printer designs. A saved change is used from the next print, in every branch."
      />
      <BarcodeLabelList />
    </RequirePermission>
  )
}
