import { StatusBar } from "expo-status-bar";
import { SafeAreaView, View } from "react-native";
import { AuthProvider } from "@/context/AuthContext";
import AppNavigator from "@/navigation/AppNavigator";

export default function App() {
  return (
    <AuthProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#f9fafb" }}>
        <StatusBar style="auto" />
        <View style={{ flex: 1 }}><AppNavigator /></View>
      </SafeAreaView>
    </AuthProvider>
  );
}
