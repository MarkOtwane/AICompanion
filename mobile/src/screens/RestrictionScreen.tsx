import { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, FlatList } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useNavigation } from "@react-navigation/native";
import { getRestrictionStatus, createEmergencyOverride, revokeEmergencyOverride, upsertUserPause, getUserPause } from "@/api/client";

export default function RestrictionScreen() {
  const navigation = useNavigation();
  const [status, setStatus] = useState<any>(null);
  const [pause, setPause] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [s, p] = await Promise.all([getRestrictionStatus(), getUserPause()]);
        if (mounted) { setStatus(s); setPause(p); }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const togglePause = async () => {
    try {
      await upsertUserPause({ isPaused: !(pause?.isPaused), reason: "Mobile toggle" });
      const p = await getUserPause();
      setPause(p);
      const s = await getRestrictionStatus();
      setStatus(s);
    } catch {
      // ignore
    }
  };

  const grantOverride = async () => {
    try {
      const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      await createEmergencyOverride({ reason: "Emergency access from mobile", expiresAt: expires });
      const s = await getRestrictionStatus();
      setStatus(s);
    } catch {
      // ignore
    }
  };

  const revokeOverride = async () => {
    try {
      await revokeEmergencyOverride();
      const s = await getRestrictionStatus();
      setStatus(s);
    } catch {
      // ignore
    }
  };

  if (loading) return null;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Restriction status</Text>
        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontWeight: "600" }}>Paused: {status?.isPaused ? "Yes" : "No"}</Text>
          <Button
            title={pause?.isPaused ? "Resume" : "Pause"}
            variant={pause?.isPaused ? "outline" : "primary"}
            onPress={togglePause}
          />
        </View>
        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontWeight: "600" }}>Override: {status?.isOverrideActive ? "Active" : "Inactive"}</Text>
          {status?.isOverrideActive ? (
            <Button title="Revoke override" variant="outline" onPress={revokeOverride} />
          ) : (
            <Button title="Grant 1-hour override" variant="ghost" onPress={grantOverride} />
          )}
        </View>
        <View>
          <Text style={{ fontWeight: "600" }}>Gaming: {status?.gaming?.restricted ? "RESTRICTED" : "Allowed"}</Text>
        </View>
      </Card>

      <Text style={{ fontSize: 16, fontWeight: "700", marginTop: 16, marginHorizontal: 16 }}>App restrictions</Text>
      <FlatList
        data={status?.restrictions || []}
        keyExtractor={(item) => String(item.appId)}
        renderItem={({ item }) => (
          <Card padding={12} style={{ marginHorizontal: 16, marginBottom: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View>
                <Text style={{ fontWeight: "600" }}>{item.appName}</Text>
                <Text style={{ fontSize: 12, color: "#6b7280" }}>{item.category}</Text>
              </View>
              <Text style={{ color: item.restricted ? "#ef4444" : "#10b981", fontWeight: "600" }}>
                {item.restricted ? "Restricted" : "Allowed"}
              </Text>
            </View>
            {item.remainingMinutes != null && (
              <Text style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
                Remaining: {item.remainingMinutes} min
              </Text>
            )}
          </Card>
        )}
      />
    </ScrollView>
  );
}
