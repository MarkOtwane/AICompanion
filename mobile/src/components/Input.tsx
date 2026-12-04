import { StyleSheet, Text, TextInput, View } from "react-native";

type InputProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: string;
  label?: string;
  error?: string;
  multiline?: boolean;
};

export function Input({
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType,
  label,
  error,
  multiline = false,
}: InputProps) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label && (
        <Text
          style={{
            fontSize: 14,
            fontWeight: "600",
            color: "#374151",
            marginBottom: 6,
          }}
        >
          {label}
        </Text>
      )}
      <TextInput
        style={[
          {
            borderWidth: 1,
            borderColor: error ? "#ef4444" : "#d1d5db",
            borderRadius: 8,
            paddingHorizontal: 12,
            paddingVertical: 12,
            color: "#111827",
            backgroundColor: "#fff",
            minHeight: multiline ? 80 : 50,
          },
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType as any}
        multiline={multiline}
        numberOfLines={multiline ? 4 : 1}
      />
      {error && (
        <Text style={{ fontSize: 12, color: "#ef4444", marginTop: 4 }}>
          {error}
        </Text>
      )}
    </View>
  );
}
