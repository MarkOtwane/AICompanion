import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function Notifications() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["notifications"], queryFn: () => api("/api/notifications") });
  const markRead = useMutation({ mutationFn: (id: number) => api(`/api/notifications/${id}/read`, { method: "PUT" }), onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }) });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Notifications</h1>
      <div className="rounded border p-4">
        {Array.isArray(data) ? data.map((n: any) => (
          <div key={n.id} className="flex justify-between py-1">
            <span>{n.title}</span>
            {!n.read && <button className="text-sm underline" onClick={() => markRead.mutate(n.id)}>Mark read</button>}
          </div>
        )) : "Loading..."}
      </div>
    </div>
  );
}
