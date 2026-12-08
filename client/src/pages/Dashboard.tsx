import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function Dashboard() {
  const { data: summary } = useQuery({ queryKey: ["summary"], queryFn: () => api("/api/usage/today") });
  const { data: restriction } = useQuery({ queryKey: ["restriction"], queryFn: () => api("/api/restriction/status") });
  const { data: notifs } = useQuery({ queryKey: ["notifications"], queryFn: () => api("/api/notifications") });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded border p-4">Screen time today: {JSON.stringify(summary)}</div>
        <div className="rounded border p-4">Restriction: {JSON.stringify(restriction)}</div>
        <div className="rounded border p-4">Notifications: {Array.isArray(notifs) ? notifs.length : 0}</div>
      </div>
    </div>
  );
}
