import { useEffect, useState } from "react";
import { View, Text, ScrollView, FlatList } from "react-native";
import { Card } from "@/components/Card";
import { getUsageToday, getUsageRange } from "@/api/client";
import { format } from "date-fns";

export default function UsageScreen() {
  const [today, setToday] = useState<any[]>([]);
  const [range, setRange] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const now = new Date();
    const start = format(now, "yyyy-MM-dd");
    const end = format(now, "yyyy-MM-dd");
    (async () => {
      try {
        const [t, r] = await Promise.all([getUsageToday(), getUsageRange(start, end)]);
        if (mounted) { setToday(t.usage); setRange(r.usage); }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Usage today</Text>
        {today.length === 0 ? (
          <Text style={{ color: "#6b7280" }}>No usage recorded today.</Text>
        ) : (
          <FlatList
            data={today}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 }}>
                <Text>App {item.appId}</Text>
                <Text style={{ fontWeight: "600" }}>{item.minutesUsed} min</Text>
              </View>
            )}
          />
        )}
      </Card>

      <Card padding={16} style={{ marginTop: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", marginBottom: 8 }}>Last 7 days</Text>
        {range.length === 0 ? (
          <Text style={{ color: "#6b7280" }}>No data.</Text>
        ) : (
          <FlatList
            data={range}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
                <Text>{item.date}</Text>
                <Text style={{ fontWeight: "600" }}>{item.minutesUsed} min</Text>
              </View>
            )}
          />
        )}
      </Card>
    </ScrollView>
  );
}
