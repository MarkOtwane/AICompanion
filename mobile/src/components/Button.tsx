import { StyleSheet, Text, TouchableOpacity, View, ActivityIndicator } from "react-native";

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "outline" | "ghost";
  disabled?: boolean;
  loading?: boolean;
};

const variantStyles = {
  primary: { backgroundColor: "#0a7ea4" },
  outline: { backgroundColor: "transparent", borderWidth: 1, borderColor: "#0a7ea4" },
  ghost: { backgroundColor: "transparent" },
} as const;

const variantTextStyles = {
  primary: { color: "#fff" },
  outline: { color: "#0a7ea4" },
  ghost: { color: "#0a7ea4" },
} as const;

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
}: ButtonProps) {
  return (
    <TouchableOpacity
      style={[
        {
          paddingVertical: 14,
          borderRadius: 10,
          alignItems: "center",
          justifyContent: "center",
          ...variantStyles[variant],
          ...(disabled && { opacity: 0.5 }),
        },
      ]}
      onPress={loading || disabled ? undefined : onPress}
      disabled={loading || disabled}
    >
      {loading ? (
        <ActivityIndicator size="small" color="#fff" />
      ) : (
        <Text
          style={[
            { fontWeight: "600", fontSize: 16 },
            variantTextStyles[variant],
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}
