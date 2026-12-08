import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function Apps() {
  const qc = useQueryClient();
  const { data: apps } = useQuery({ queryKey: ["userApps"], queryFn: () => api("/api/user/applications") });
  const { data: catalog } = useQuery({ queryKey: ["catalog"], queryFn: () => api("/api/applications") });
  const add = useMutation({ mutationFn: (appId: number) => api("/api/user/applications", { method: "POST", body: JSON.stringify({ appId }) }), onSuccess: () => qc.invalidateQueries({ queryKey: ["userApps"] }) });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Apps</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded border p-4">
          <h2 className="font-medium mb-2">Managed</h2>
          {Array.isArray(apps) ? apps.map((a: any) => <div key={a.id}>{a.app?.name ?? a.appId}</div>) : "Loading..."}
        </div>
        <div className="rounded border p-4">
          <h2 className="font-medium mb-2">Catalog</h2>
          {Array.isArray(catalog) ? catalog.map((c: any) => (
            <div key={c.id} className="flex justify-between py-1">
              <span>{c.name}</span>
              <button className="text-sm underline" onClick={() => add.mutate(c.id)}>Add</button>
            </div>
          )) : "Loading..."}
        </div>
      </div>
    </div>
  );
}
