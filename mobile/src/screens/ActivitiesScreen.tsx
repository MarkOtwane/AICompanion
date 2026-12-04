import { useState, useEffect } from "react";
import { View, Text, ScrollView, FlatList, TouchableOpacity, Alert } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { useNavigation } from "@react-navigation/native";
import { getActivities, createActivity, deleteActivity } from "@/api/client";

export default function ActivitiesScreen() {
  const navigation = useNavigation();
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("");

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getActivities();
        if (mounted) setActivities(data.activities);
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const add = async () => {
    if (!name || !duration) return;
    try {
      await createActivity({ name, durationMinutes: Number(duration) });
      setName("");
      setDuration("");
      const data = await getActivities();
      setActivities(data.activities);
    } catch {
      // ignore
    }
  };

  const remove = async (id: number) => {
    try {
      await deleteActivity(id);
      setActivities(activities.filter((a) => a.id !== id));
    } catch {
      // ignore
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Add activity</Text>
        <Input label="Name" value={name} onChangeText={setName} placeholder="Read a book" />
        <Input label="Duration (min)" value={duration} onChangeText={setDuration} keyboardType="numeric" />
        <Button title="Create" variant="outline" onPress={add} />
      </Card>

      <Text style={{ fontSize: 16, fontWeight: "700", marginTop: 16, marginHorizontal: 16 }}>Your activities</Text>
      <FlatList
        data={activities}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => navigation.navigate("ActivityDetail", { id: item.id })}
            style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: "#e5e7eb" }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View>
                <Text style={{ fontWeight: "600" }}>{item.name}</Text>
                <Text style={{ fontSize: 12, color: "#6b7280" }}>{item.durationMinutes} min • {item.priority}</Text>
              </View>
              <TouchableOpacity onPress={() => remove(item.id)}>
                <Text style={{ color: "#ef4444" }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}
      />
    </ScrollView>
  );
}
