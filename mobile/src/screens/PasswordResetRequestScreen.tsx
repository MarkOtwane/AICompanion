import { useState } from "react";
import { View, Text, ScrollView, KeyboardAvoidingView, TouchableOpacity } from "react-native";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Card } from "@/components/Card";
import { passwordResetRequest } from "@/api/client";

export default function PasswordResetRequestScreen() {
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: any) => {
    e?.preventDefault?.();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      await passwordResetRequest(username);
      setMessage("If the account exists, a reset link has been sent.");
    } catch (err: any) {
      setError(err?.message || "Request failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 24 }}>
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ fontSize: 28, fontWeight: "bold", color: "#0a7ea4" }}>Reset password</Text>
        </View>
        <Card padding={20}>
          <Text style={{ fontSize: 16, color: "#6b7280", marginBottom: 16 }}>
            Enter your username to receive a reset token.
          </Text>
          {error && <Text style={{ color: "#ef4444", marginBottom: 12 }}>{error}</Text>}
          {message && <Text style={{ color: "#10b981", marginBottom: 16, fontWeight: "600" }}>{message}</Text>}
          <Input label="Username" value={username} onChangeText={setUsername} placeholder="jane_doe" />
          <Button title="Request reset" loading={loading} onPress={handleSubmit} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
