import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./api";


export type Person = { id: string; name: string };

export type Authorship = {
  created_at: string;
  created_by: Person | null;
  updated_at: string;
  updated_by: Person | null;
};

export type Holding = { noun: string; count: number };

export function useWrite<Input, Result>(write: (input: Input) => Promise<Result>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: write, onSuccess: () => client.invalidateQueries() });
}

export function useDeleteImpact<T>(kind: string, id: number) {
  return useQuery({
    queryKey: [kind, id, "impact"],
    queryFn: () => api<T>(`/${kind}/${id}/delete-impact`),
    gcTime: 0,
  });
}

export function useDeleteRecord(kind: string, id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>(`/${kind}/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      client.invalidateQueries({
        predicate: (query) => !(query.queryKey[0] === kind && query.queryKey[1] === id),
      }),
  });
}
