import { StyleSheet, View } from "react-native";

type CardProps = {
  children: React.ReactNode;
  padding?: number;
};

export function Card({ children, padding = 16 }: CardProps) {
  return (
    <View
      style={[
        {
          backgroundColor: "#fff",
          borderRadius: 12,
          padding,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
          marginHorizontal: 16,
          marginVertical: 8,
        },
      ]}
    >
      {children}
    </View>
  );
}
