import { useEffect, useState } from "react";
import { View, Text, ScrollView, FlatList, TouchableOpacity } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import {
  getNotifications,
  createNotification,
  markNotificationRead,
} from "@/api/client";

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState("activity_reminder");

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getNotifications();
        if (mounted) setNotifications(data.notifications);
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const add = async () => {
    if (!title || !body) return;
    try {
      const scheduled = new Date(Date.now() + 60 * 1000).toISOString();
      await createNotification({ type, title, body, scheduledFor: scheduled });
      setTitle("");
      setBody("");
      const data = await getNotifications();
      setNotifications(data.notifications);
    } catch {
      // ignore
    }
  };

  const read = async (id: number) => {
    try {
      await markNotificationRead(id);
      setNotifications(notifications.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch {
      // ignore
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Send a notification</Text>
        <Input label="Title" value={title} onChangeText={setTitle} />
        <Input label="Body" value={body} onChangeText={setBody} />
        <Button title="Schedule" variant="outline" onPress={add} />
      </Card>

      <Text style={{ fontSize: 16, fontWeight: "700", marginTop: 16, marginHorizontal: 16 }}>Notifications</Text>
      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => read(item.id)}
            style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: "#e5e7eb" }}
          >
            <View>
              <Text style={{ fontWeight: "600" }}>{item.title}</Text>
              <Text style={{ fontSize: 12, color: "#6b7280" }}>{item.body}</Text>
              <Text style={{ fontSize: 11, color: item.read ? "#10b981" : "#ef4444" }}>
                {item.read ? "Read" : "Unread"} • {item.type}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </ScrollView>
  );
}
