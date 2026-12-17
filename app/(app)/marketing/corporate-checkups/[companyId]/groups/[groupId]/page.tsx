import { notFound, redirect } from "next/navigation"

import { parseRouteId } from "@/lib/route-params"
import { checkupCompanyGroupsHref } from "@/modules/shared/billing/corporate-checkups/routes"

/** A group has no page of its own: the breadcrumb's link to it opens the company's Exam Groups. */
export default async function CorporateCheckupGroupPage({
  params,
}: PageProps<"/marketing/corporate-checkups/[companyId]/groups/[groupId]">) {
  const companyId = parseRouteId((await params).companyId)
  if (companyId === null) {
    notFound()
  }
  redirect(checkupCompanyGroupsHref(companyId))
}
