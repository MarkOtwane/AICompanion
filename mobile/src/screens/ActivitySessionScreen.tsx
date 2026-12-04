import { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, FlatList, Alert } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import {
  createActivitySession,
  endActivitySession,
  verifyActivitySession,
  getActivitySessions,
} from "@/api/client";

type Route = RouteProp<{ ActivitySession: { activityId: number } }, "ActivitySession">;

export default function ActivitySessionScreen() {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [elapsed, setElapsed] = useState("");
  const [method, setMethod] = useState("timed");
  const [evidence, setEvidence] = useState("");
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await createActivitySession(route.params.activityId);
        if (mounted) setSession(data.session);
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [route.params.activityId]);

  const end = async () => {
    if (!session) return;
    try {
      const data = await endActivitySession(session.id, Number(elapsed || 0));
      setSession(data.session);
    } catch {
      // ignore
    }
  };

  const verify = async () => {
    if (!session) return;
    try {
      const data = await verifyActivitySession(session.id, method, evidence || undefined);
      setSession(data.session);
      setVerified(true);
    } catch {
      // ignore
    }
  };

  if (loading || !session) return null;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Activity session</Text>
        <Text style={{ color: "#6b7280", marginBottom: 12 }}>
          Started: {new Date(session.startedAt).toLocaleTimeString()}
        </Text>
        {session.endedAt ? (
          <Text style={{ fontWeight: "600" }}>Session ended: {session.elapsedMinutes} min</Text>
        ) : (
          <>
            <Input label="Elapsed minutes" value={elapsed} onChangeText={setElapsed} keyboardType="numeric" />
            <Button title="End session" variant="outline" onPress={end} />
          </>
        )}
      </Card>

      {!session.endedAt && !verified && (
        <Card padding={16} style={{ marginTop: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: "600", marginBottom: 8 }}>Verify completion</Text>
          <Input label="Evidence (optional)" value={evidence} onChangeText={setEvidence} />
          <Button title="Verify" variant="ghost" onPress={verify} />
        </Card>
      )}

      {verified && (
        <Card padding={16} style={{ marginTop: 12 }}>
          <Text style={{ color: "#10b981", fontWeight: "600" }}>Session verified!</Text>
        </Card>
      )}
    </ScrollView>
  );
}
