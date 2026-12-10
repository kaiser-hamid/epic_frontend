import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { PageHeader } from "@/components/page-header"
import { DiscountReferenceList } from "@/modules/shared/billing/discount-references/components/discount-reference-list"
import {
  findMarketingList,
  marketingLists,
} from "@/modules/shared/billing/discount-references/lists"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

/** The lists are fixed, so each page (and its title) is prerendered rather than read per request. */
export function generateStaticParams() {
  return marketingLists.map((list) => ({ list: list.slug }))
}

export async function generateMetadata({
  params,
}: PageProps<"/marketing/discount-beneficiaries/[list]">): Promise<Metadata> {
  const list = findMarketingList((await params).list)
  return { title: list?.label ?? "Discount Beneficiaries" }
}

export default async function MarketingListPage({
  params,
}: PageProps<"/marketing/discount-beneficiaries/[list]">) {
  const list = findMarketingList((await params).list)
  if (list === null) {
    notFound()
  }

  return (
    <RequirePermission permission={SharedPermission.DiscountReferenceView}>
      <PageHeader
        title={list.label}
        description="A list a discount is given for: the cashier picks an active entry on the bill."
      />
      <DiscountReferenceList key={list.slug} slug={list.slug} />
    </RequirePermission>
  )
}
