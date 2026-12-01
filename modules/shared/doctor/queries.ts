"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  createDoctor,
  listDoctorDepartments,
  lookupDoctors,
} from "@/modules/shared/doctor/api"

export const doctorKeys = {
  all: ["shared", "doctors"] as const,
  lookups: () => [...doctorKeys.all, "lookup"] as const,
  lookup: (search: string) => [...doctorKeys.lookups(), search] as const,
  departments: () => [...doctorKeys.all, "departments"] as const,
}

/** Reference data: cached for a minute per term. `search` is submitted with Enter; "" runs no request. */
export function useDoctorLookup(search: string) {
  const term = search.trim()
  return useQuery({
    queryKey: doctorKeys.lookup(term),
    queryFn: () => lookupDoctors(term),
    enabled: term !== "",
    staleTime: 60_000,
  })
}

/** Department options of the add-doctor form; fetched once it opens. */
export function useDoctorDepartments(enabled: boolean) {
  return useQuery({
    queryKey: doctorKeys.departments(),
    queryFn: listDoctorDepartments,
    enabled,
    staleTime: 5 * 60_000,
  })
}

/** The cached lookups are dropped, so the new doctor turns up in the next search. */
export function useCreateDoctor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createDoctor,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: doctorKeys.lookups() }),
  })
}
