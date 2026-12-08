import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function Coach() {
  const { data: report } = useQuery({ queryKey: ["coachReport"], queryFn: () => api("/api/ai/coach/report") });
  const analyze = useMutation({ mutationFn: () => api("/api/ai/coach/analyze", { method: "POST" }) });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">AI Coach</h1>
      <button className="rounded bg-primary px-3 py-2 text-primary-foreground" onClick={() => analyze.mutate()}>Analyze</button>
      <div className="rounded border p-4">Report: {JSON.stringify(report)}</div>
      <div className="rounded border p-4">Analysis: {JSON.stringify(analyze.data)}</div>
    </div>
  );
}
