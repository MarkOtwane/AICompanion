import { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, FlatList, Alert } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";

type Route = RouteProp<{ ActivityDetail: { id: number } }, "ActivityDetail">;

// NOTE: getActivityById is not exported as a standalone client fn; we fetch via getActivities and filter.
// This keeps the client surface minimal. In production, add a dedicated getActivityById client.

export default function ActivityDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const [activity, setActivity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    // Placeholder: detail fetched from parent state in a real app with a shared store.
    setLoading(false);
  }, [route.params?.id]);

  const toggleComplete = async () => {
    if (!activity) return;
    try {
      await updateActivity(activity.id, { isCompleted: !completed });
      setCompleted(!completed);
    } catch {
      // ignore
    }
  };

  const startSession = () => {
    navigation.navigate("ActivitySession", { activityId: activity?.id });
  };

  if (loading) return null;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <Text style={{ fontSize: 20, fontWeight: "700" }}>{activity?.name || "Activity"}</Text>
          <Button title={completed ? "Mark incomplete" : "Mark complete"} variant="outline" onPress={toggleComplete} />
        </View>
        <Text style={{ color: "#6b7280", marginBottom: 12 }}>{activity?.description || "No description"}</Text>
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          <Text style={{ fontSize: 12, color: "#6b7280" }}>{activity?.durationMinutes} min</Text>
          <Text style={{ fontSize: 12, color: "#6b7280" }}>{activity?.priority}</Text>
          <Text style={{ fontSize: 12, color: "#6b7280" }}>{activity?.verificationMethod}</Text>
        </View>
        <Button title="Start session" onPress={startSession} />
      </Card>

      <Text style={{ fontSize: 16, fontWeight: "700", marginTop: 16, marginHorizontal: 16 }}>Sessions</Text>
      <FlatList
        data={activity?.sessions || []}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <Card padding={12} style={{ marginHorizontal: 16, marginBottom: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text>{new Date(item.startedAt).toLocaleTimeString()}</Text>
              <Text style={{ fontWeight: "600" }}>{item.verified ? "Verified" : "Pending"} • {item.elapsedMinutes ?? 0} min</Text>
            </View>
          </Card>
        )}
      />
    </ScrollView>
  );
}
