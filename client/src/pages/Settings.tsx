import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function Settings() {
  const { user } = useAuth();
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: () => api("/api/user/settings").catch(() => null) });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <div className="rounded border p-4">User: {user?.username}</div>
      <div className="rounded border p-4">Settings: {JSON.stringify(settings)}</div>
      <button className="rounded border px-3 py-2" onClick={() => api("/api/export").then((d) => console.log(d))}>Export Data</button>
    </div>
  );
}
