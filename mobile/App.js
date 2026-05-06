import { StatusBar } from "expo-status-bar";
import { SafeAreaView, ScrollView, Text, View, StyleSheet } from "react-native";
import TripStarter from "./src/screens/TripStarter";

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Travel App</Text>
        <Text style={styles.subtitle}>Plan trips, pack smart, and stay weather-ready.</Text>
        <TripStarter />
      </ScrollView>
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3f7fb"
  },
  content: {
    padding: 20,
    gap: 14
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: "#0d2238"
  },
  subtitle: {
    color: "#36506b",
    marginBottom: 12
  }
});
