import { useState } from "react";
import { View, Text, ScrollView, KeyboardAvoidingView, TouchableOpacity } from "react-native";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Card } from "@/components/Card";
import { useAuth } from "@/context/AuthContext";
import { registerSchema } from "@/types";

export default function RegisterScreen() {
  const { register } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: any) => {
    e?.preventDefault?.();
    setError("");
    setLoading(true);
    try {
      registerSchema.parse({ username, email, password });
      await register(username, email || undefined, password);
    } catch (err: any) {
      setError(err?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 24 }}>
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ fontSize: 32, fontWeight: "bold", color: "#0a7ea4" }}>MediaBot</Text>
          <Text style={{ fontSize: 16, color: "#6b7280", marginTop: 8 }}>Create your account</Text>
        </View>
        <Card padding={20}>
          <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 16 }}>Create account</Text>
          {error && <Text style={{ color: "#ef4444", marginBottom: 12 }}>{error}</Text>}
          <Input label="Username" value={username} onChangeText={setUsername} placeholder="jane_doe" />
          <Input label="Email" value={email} onChangeText={setEmail} placeholder="jane@example.com" keyboardType="email-address" />
          <Input label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />
          <Button title="Create account" loading={loading} onPress={handleSubmit} />
        </Card>
        <View style={{ alignItems: "center", marginTop: 20 }}>
          <Text style={{ color: "#6b7280", fontSize: 14 }}>
            Already have an account?{" "}
            <TouchableOpacity onPress={() => {}}>
              <Text style={{ color: "#0a7ea4", fontWeight: "600" }}>Sign in</Text>
            </TouchableOpacity>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
