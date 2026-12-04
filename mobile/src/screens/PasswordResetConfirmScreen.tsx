import { useState } from "react";
import { View, Text, ScrollView, KeyboardAvoidingView, TouchableOpacity } from "react-native";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Card } from "@/components/Card";
import { useNavigation } from "@react-navigation/native";
import { passwordResetConfirm } from "@/api/client";
import { RouteProp, useRoute } from "@react-navigation/native";

type Route = RouteProp<typeof import("@/navigation/AppNavigator").AppNavigator, "PasswordResetConfirm">;

export default function PasswordResetConfirmScreen() {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const { token } = (route.params as { token?: string }) || {};
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: any) => {
    e?.preventDefault?.();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      if (!token) throw new Error("Missing reset token");
      await passwordResetConfirm(token, password);
      setMessage("Password reset successful. You can now sign in.");
    } catch (err: any) {
      setError(err?.message || "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 24 }}>
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ fontSize: 28, fontWeight: "bold", color: "#0a7ea4" }}>Set new password</Text>
        </View>
        <Card padding={20}>
          <Text style={{ fontSize: 16, color: "#6b7280", marginBottom: 16 }}>
            Choose a new password (8+ characters).
          </Text>
          {error && <Text style={{ color: "#ef4444", marginBottom: 12 }}>{error}</Text>}
          {message && <Text style={{ color: "#10b981", marginBottom: 16, fontWeight: "600" }}>{message}</Text>}
          <Input label="New password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />
          <Button title="Reset password" loading={loading} onPress={handleSubmit} />
        </Card>
        <View style={{ alignItems: "center", marginTop: 20 }}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={{ color: "#0a7ea4", fontWeight: "600" }}>Back to sign in</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
