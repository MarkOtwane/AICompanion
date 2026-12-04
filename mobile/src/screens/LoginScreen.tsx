import { useState } from "react";
import { View, Text, ScrollView, KeyboardAvoidingView, TouchableOpacity } from "react-native";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Card } from "@/components/Card";
import { useAuth } from "@/context/AuthContext";
import { loginSchema } from "@/types";

export default function LoginScreen() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: any) => {
    e?.preventDefault?.();
    setError("");
    setLoading(true);
    try {
      loginSchema.parse({ username, password });
      await login(username, password);
    } catch (err: any) {
      setError(err?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 24 }}>
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ fontSize: 32, fontWeight: "bold", color: "#0a7ea4" }}>MediaBot</Text>
          <Text style={{ fontSize: 16, color: "#6b7280", marginTop: 8 }}>Screen-time discipline</Text>
        </View>
        <Card padding={20}>
          <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 16 }}>Welcome back</Text>
          {error && <Text style={{ color: "#ef4444", marginBottom: 12 }}>{error}</Text>}
          <Input label="Username" value={username} onChangeText={setUsername} placeholder="jane_doe" />
          <Input label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />
          <Button title="Sign in" loading={loading} onPress={handleSubmit} />
        </Card>
        <View style={{ alignItems: "center", marginTop: 20 }}>
          <TouchableOpacity onPress={() => {}} style={{ marginBottom: 12 }}>
            <Text style={{ color: "#6b7280", fontSize: 14 }}>Forgot password?</Text>
          </TouchableOpacity>
          <Text style={{ color: "#6b7280", fontSize: 14 }}>
            Don't have an account?{" "}
            <TouchableOpacity onPress={() => {}}>
              <Text style={{ color: "#0a7ea4", fontWeight: "600" }}>Create one</Text>
            </TouchableOpacity>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
