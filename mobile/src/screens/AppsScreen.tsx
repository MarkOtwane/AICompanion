import { useEffect, useState } from "react";
import { View, Text, ScrollView, FlatList, TouchableOpacity } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { getApplications, getUserApplications, upsertUserApplication } from "@/api/client";

export default function AppsScreen() {
  const [apps, setApps] = useState<any[]>([]);
  const [userApps, setUserApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [limit, setLimit] = useState("");
  const [restricted, setRestricted] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [a, ua] = await Promise.all([getApplications(), getUserApplications()]);
        if (mounted) { setApps(a.applications); setUserApps(ua.userApplications); }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const save = async () => {
    if (!selectedAppId) return;
    try {
      await upsertUserApplication({
        appId: selectedAppId,
        dailyLimitMinutes: limit ? Number(limit) : undefined,
        isRestricted: restricted,
      });
      const ua = await getUserApplications();
      setUserApps(ua.userApplications);
      setSelectedAppId(null);
      setLimit("");
      setRestricted(false);
    } catch {
      // ignore
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Set app limits</Text>
        <Input
          label="Daily limit (minutes)"
          value={limit}
          onChangeText={setLimit}
          keyboardType="numeric"
        />
        <Button
          title="Save limit"
          variant="outline"
          onPress={save}
          disabled={!selectedAppId}
        />
      </Card>

      <Text style={{ fontSize: 16, fontWeight: "700", marginTop: 16, marginHorizontal: 16 }}>Your apps</Text>
      <FlatList
        data={userApps}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => {
          const app = apps.find((a) => a.id === item.appId);
          return (
            <TouchableOpacity
              onPress={() => {
                setSelectedAppId(item.appId);
                setLimit(String(item.dailyLimitMinutes ?? ""));
                setRestricted(!!item.isRestricted);
              }}
              style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: "#e5e7eb" }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View>
                  <Text style={{ fontWeight: "600" }}>{app?.name || "Unknown"}</Text>
                  <Text style={{ fontSize: 12, color: "#6b7280" }}>{app?.category || ""}</Text>
                </View>
                <Text style={{ fontSize: 12, color: item.isRestricted ? "#ef4444" : "#6b7280" }}>
                  {item.isRestricted ? "Restricted" : item.dailyLimitMinutes != null ? `${item.dailyLimitMinutes} min/day` : "No limit"}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </ScrollView>
  );
}
