import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function Activities() {
  const qc = useQueryClient();
  const { data: activities } = useQuery({ queryKey: ["activities"], queryFn: () => api("/api/activities") });
  const [name, setName] = useState("");
  const create = useMutation({ mutationFn: (n: string) => api("/api/activities", { method: "POST", body: JSON.stringify({ name: n, durationMinutes: 30 }) }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["activities"] }); setName(""); } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Activities</h1>
      <div className="flex gap-2">
        <input className="border rounded px-2 py-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="New activity" />
        <button className="rounded bg-primary px-3 py-1 text-primary-foreground" onClick={() => name && create.mutate(name)}>Add</button>
      </div>
      <div className="rounded border p-4">
        {Array.isArray(activities) ? activities.map((a: any) => <div key={a.id}>{a.name} ({a.durationMinutes}m)</div>) : "Loading..."}
      </div>
    </div>
  );
}
