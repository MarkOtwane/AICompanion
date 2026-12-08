import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function Analytics() {
  const { data } = useQuery({ queryKey: ["usageRange"], queryFn: () => api("/api/usage/range?days=7").catch(() => api("/api/usage/range")) });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Analytics</h1>
      <div className="rounded border p-4">Usage range: {JSON.stringify(data)}</div>
    </div>
  );
}
