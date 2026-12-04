import { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, FlatList } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import {
  getGamingConfig,
  upsertGamingConfig,
  createGamingSession,
  endGamingSession,
  getGamingSessions,
} from "@/api/client";

export default function GamingScreen() {
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [daily, setDaily] = useState("");
  const [session, setSession] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [activeSession, setActiveSession] = useState<any>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [c, s] = await Promise.all([getGamingConfig(), getGamingSessions()]);
        if (mounted) {
          setConfig(c.config);
          setEnabled(!!c.config?.isEnabled);
          const active = (s.sessions || []).find((x: any) => !x.endedAt);
          setActiveSession(active);
        }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const save = async () => {
    try {
      await upsertGamingConfig({
        dailyLimitMinutes: daily ? Number(daily) : undefined,
        sessionLimitMinutes: session ? Number(session) : undefined,
        isEnabled: enabled,
      });
      const c = await getGamingConfig();
      setConfig(c.config);
      setEnabled(!!c.config?.isEnabled);
    } catch {
      // ignore
    }
  };

  const start = async () => {
    try {
      const data = await createGamingSession({});
      setActiveSession(data.session);
    } catch {
      // ignore
    }
  };

  const end = async () => {
    if (!activeSession) return;
    try {
      await endGamingSession(activeSession.id, 0);
      setActiveSession(null);
    } catch {
      // ignore
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Gaming limits</Text>
        <Input label="Daily limit (min)" value={daily} onChangeText={setDaily} keyboardType="numeric" />
        <Input label="Session limit (min)" value={session} onChangeText={setSession} keyboardType="numeric" />
        <Button title="Save config" variant="outline" onPress={save} />
        <View style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TouchableOpacity
            onPress={() => setEnabled(!enabled)}
            style={{ width: 20, height: 20, borderWidth: 2, borderColor: enabled ? "#0a7ea4" : "#d1d5db", borderRadius: 10, justifyContent: "center", alignItems: "center", backgroundColor: enabled ? "#0a7ea4" : "transparent" }}
          >
            {enabled && <Text style={{ color: "#fff", fontSize: 10, fontWeight: "bold" }}>✓</Text>}
          </TouchableOpacity>
          <Text style={{ fontWeight: "600" }}>Gaming restrictions enabled</Text>
        </View>
      </Card>

      <Card padding={16} style={{ marginTop: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", marginBottom: 8 }}>Status</Text>
        <Text>Active session: {activeSession ? "Yes" : "No"}</Text>
        {activeSession ? (
          <Button title="End session" variant="outline" onPress={end} />
        ) : (
          <Button title="Start gaming session" onPress={start} />
        )}
      </Card>
    </ScrollView>
  );
}
