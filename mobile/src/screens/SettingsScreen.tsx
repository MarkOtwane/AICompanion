import { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Alert } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { exportData, deleteAccount } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import { useNavigation } from "@react-navigation/native";

export default function SettingsScreen() {
  const { user, logout: authLogout } = useAuth();
  const navigation = useNavigation();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const doExport = async () => {
    setExporting(true);
    try {
      const data = await exportData();
      Alert.alert("Data exported", JSON.stringify(data, null, 2).slice(0, 500) + "...");
    } catch {
      Alert.alert("Export failed");
    } finally {
      setExporting(false);
    }
  };

  const doDelete = async () => {
    const confirmed = await new Promise<boolean>((res) =>
      Alert.alert(
        "Delete account",
        "This permanently deletes your account and all data.",
        [
          { text: "Cancel", style: "cancel", onPress: () => res(false) },
          { text: "Delete", style: "destructive", onPress: () => res(true) },
        ]
      )
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      await deleteAccount();
      authLogout();
    } catch {
      Alert.alert("Deletion failed");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Account</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#e5e7eb" }}>
          <Text>Username</Text>
          <Text style={{ fontWeight: "600" }}>{user?.username}</Text>
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#e5e7eb" }}>
          <Text>Email</Text>
          <Text>{user?.email || "Not set"}</Text>
        </View>
      </Card>

      <Card padding={16} style={{ marginTop: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", marginBottom: 12 }}>Data</Text>
        <Button title="Export my data" loading={exporting} onPress={doExport} />
      </Card>

      <Card padding={16} style={{ marginTop: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", marginBottom: 12 }}>Danger zone</Text>
        <Button title="Delete account" variant="outline" loading={deleting} onPress={doDelete} />
      </Card>

      <Button title="Sign out" variant="ghost" onPress={authLogout} />
    </ScrollView>
  );
}
