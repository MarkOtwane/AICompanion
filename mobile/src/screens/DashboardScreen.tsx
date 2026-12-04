import { useEffect, useState } from "react";
import { View, Text, ScrollView, RefreshControl, TouchableOpacity } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useAuth } from "@/context/AuthContext";
import { getDashboardSummary, logout } from "@/api/client";

export default function DashboardScreen() {
  const { user, logout: authLogout } = useAuth();
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getDashboardSummary();
        if (mounted) setSummary(data);
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const data = await getDashboardSummary();
      setSummary(data);
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  };

  const stat = (label: string, value: string | number, color: string) => (
    <View style={{ alignItems: "center", flex: 1 }}>
      <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>{label}</Text>
      <Text style={{ fontSize: 20, fontWeight: "700", color }}>{value}</Text>
    </View>
  );

  return (
    <ScrollView
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={{ padding: 16 }}
    >
      <View style={{ flexDirection: "row", marginBottom: 16 }}>
        <TouchableOpacity onPress={authLogout} style={{ padding: 8 }}>
          <Text style={{ color: "#0a7ea4", fontWeight: "600" }}>Sign out</Text>
        </TouchableOpacity>
      </View>
      <View style={{ marginBottom: 16 }}>
        <Text style={{ fontSize: 22, fontWeight: "700", marginBottom: 8 }}>Hello, {user?.username}</Text>
        <Text style={{ color: "#6b7280", fontSize: 14 }}>Today's screen time at a glance</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
        {stat("Total", summary?.totalScreenTime ?? "--", "#111827")}
        {stat("Social", summary?.socialTime ?? "--", "#0a7ea4")}
        {stat("Gaming", summary?.gamingTime ?? "--", "#ef4444")}
        {stat("Productive", summary?.productiveTime ?? "--", "#10b981")}
      </View>
      <Card padding={16}>
        <Text style={{ fontSize: 16, fontWeight: "700", marginBottom: 8 }}>Tasks</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text>{summary?.tasksCompleted ?? 0} / {summary?.tasksTotal ?? 0} completed</Text>
          <Text style={{ fontWeight: "600" }}>Remaining: {summary?.remainingAllowance ?? "--"} min</Text>
        </View>
      </Card>
      <Button title="Check restriction status" onPress={() => {}} />
    </ScrollView>
  );
}
