import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function Gaming() {
  const { data: config } = useQuery({ queryKey: ["gamingConfig"], queryFn: () => api("/api/gaming/config") });
  const { data: sessions } = useQuery({ queryKey: ["gamingSessions"], queryFn: () => api("/api/gaming/sessions") });
  const start = useMutation({ mutationFn: () => api("/api/gaming/sessions", { method: "POST", body: JSON.stringify({}) }) });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Gaming</h1>
      <div className="rounded border p-4">Config: {JSON.stringify(config)}</div>
      <button className="rounded bg-primary px-3 py-2 text-primary-foreground" onClick={() => start.mutate()}>Start Session</button>
      <div className="rounded border p-4">Sessions: {JSON.stringify(sessions)}</div>
    </div>
  );
}
