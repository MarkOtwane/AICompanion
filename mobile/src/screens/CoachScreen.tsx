import { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, FlatList } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { analyzeUsage, coachReport } from "@/api/client";

export default function CoachScreen() {
  const [analysis, setAnalysis] = useState<any>(null);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const runAnalyze = async () => {
    setLoading(true);
    try {
      const data = await analyzeUsage();
      setAnalysis(data.analysis);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const runReport = async () => {
    setLoading(true);
    try {
      const data = await coachReport("weekly");
      setReport(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card padding={16}>
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 12 }}>AI Productivity Coach</Text>
        <Button title="Analyze my usage" loading={loading} onPress={runAnalyze} />
        {analysis && (
          <View style={{ marginTop: 12 }}>
            <Text style={{ fontWeight: "600", marginBottom: 6 }}>Summary</Text>
            <Text style={{ color: "#6b7280" }}>{analysis.summary}</Text>
            <Text style={{ fontWeight: "600", marginTop: 8 }}>Suggestions</Text>
            <FlatList
              data={analysis.suggestions || []}
              keyExtractor={(_, i) => String(i)}
              renderItem={({ item }) => (
                <TouchableOpacity style={{ paddingVertical: 4 }}>
                  <Text style={{ color: "#0a7ea4" }}>• {item}</Text>
                </TouchableOpacity>
              )}
            />
            <View style={{ marginTop: 8, flexDirection: "row", gap: 6 }}>
              <Text style={{ fontWeight: "600" }}>Focus score:</Text>
              <Text style={{ fontWeight: "700" }}>{analysis.focusScore}</Text>
              <Text style={{ fontWeight: "600" }}>Risk:</Text>
              <Text style={{ fontWeight: "700", color: analysis.riskLevel === "high" ? "#ef4444" : analysis.riskLevel === "medium" ? "#f59e0b" : "#10b981" }}>{analysis.riskLevel}</Text>
            </View>
          </View>
        )}
      </Card>

      <Card padding={16} style={{ marginTop: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", marginBottom: 8 }}>Weekly report</Text>
        <Button title="Generate report" loading={loading} onPress={runReport} />
        {report && (
          <View style={{ marginTop: 8 }}>
            <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Screen time: {report.totalScreenTime} min</Text>
            <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Social: {report.socialTime} min</Text>
            <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Gaming: {report.gamingTime} min</Text>
            <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Productive: {report.productiveTime} min</Text>
            <Text style={{ fontSize: 12, color: "#6b7280", marginBottom: 4 }}>Tasks: {report.tasksCompleted} / {report.tasksTotal}</Text>
          </View>
        )}
      </Card>
    </ScrollView>
  );
}
