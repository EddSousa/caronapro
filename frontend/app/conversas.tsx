import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { theme, API_URL } from "../src/theme";

type Conversation = {
  ride_id: string;
  last_text: string;
  last_timestamp: string;
  last_user_name: string;
  message_count: number;
  ride_user_name: string;
  ride_user_photo: string;
  ride_type: "driver" | "passenger";
  ride_confirmed: boolean;
  event_name: string;
};

export default function Conversas() {
  const router = useRouter();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/conversations`);
      const data = await res.json();
      setConvs(Array.isArray(data) ? data : []);
    } catch (e) {
      setConvs([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    load();
  }, [load]);

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMin = Math.floor(diffMs / 60000);
      if (diffMin < 1) return "agora";
      if (diffMin < 60) return `${diffMin} min`;
      const diffH = Math.floor(diffMin / 60);
      if (diffH < 24) return `${diffH}h`;
      return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    } catch {
      return "";
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={20} color={theme.text} />
        </TouchableOpacity>
        <View>
          <Text style={styles.title}>Conversas</Text>
          <Text style={styles.subtitle}>
            {convs.length} {convs.length === 1 ? "ativa" : "ativas"}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={theme.text}
          />
        }
      >
        {loading ? (
          <ActivityIndicator color={theme.text} style={{ marginTop: 40 }} />
        ) : convs.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Feather name="message-circle" size={32} color={theme.passenger} />
            </View>
            <Text style={styles.emptyTitle}>Nenhuma conversa ainda</Text>
            <Text style={styles.emptyText}>
              Quando você solicitar uma vaga ou oferecer carona em algum evento,
              a conversa aparecerá aqui para combinar os detalhes do embarque.
            </Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => router.push("/")}
            >
              <Feather name="calendar" size={14} color="#042F21" />
              <Text style={styles.emptyBtnText}>Ver eventos</Text>
            </TouchableOpacity>
          </View>
        ) : (
          convs.map((c) => {
            const isDriver = c.ride_type === "driver";
            const accent = isDriver ? theme.driver : theme.passenger;
            return (
              <TouchableOpacity
                key={c.ride_id}
                style={styles.row}
                onPress={() => router.push(`/chat/${c.ride_id}`)}
                testID={`conversation-${c.ride_id}`}
              >
                <View style={styles.avatarWrap}>
                  <Image source={{ uri: c.ride_user_photo }} style={styles.avatar} />
                  <View style={[styles.typeDot, { backgroundColor: accent }]}>
                    <Feather
                      name={isDriver ? "navigation" : "user"}
                      size={9}
                      color={isDriver ? "#042F21" : "#0B1E3F"}
                    />
                  </View>
                </View>
                <View style={styles.body}>
                  <View style={styles.topRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {c.ride_user_name}
                    </Text>
                    <Text style={styles.time}>{formatTime(c.last_timestamp)}</Text>
                  </View>
                  <Text style={styles.event} numberOfLines={1}>
                    {c.event_name}
                  </Text>
                  <View style={styles.bottomRow}>
                    <Text style={styles.preview} numberOfLines={1}>
                      <Text style={{ color: theme.textMuted }}>
                        {c.last_user_name === "Você" ? "Você: " : ""}
                      </Text>
                      {c.last_text}
                    </Text>
                    {c.ride_confirmed && (
                      <View style={styles.confirmedPill}>
                        <Feather name="check-circle" size={10} color={theme.driver} />
                        <Text style={styles.confirmedPillText}>Confirmada</Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.border,
  },
  title: { color: theme.text, fontSize: 18, fontWeight: "800", textAlign: "center" },
  subtitle: {
    color: theme.textSecondary,
    fontSize: 12,
    textAlign: "center",
    marginTop: 2,
  },
  scroll: { padding: 16, paddingBottom: 40 },
  empty: { alignItems: "center", marginTop: 80, gap: 14, paddingHorizontal: 30 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.passengerBg,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.passengerBorder,
  },
  emptyTitle: { color: theme.text, fontSize: 17, fontWeight: "700" },
  emptyText: {
    color: theme.textSecondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.driver,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 8,
  },
  emptyBtnText: { color: "#042F21", fontSize: 13, fontWeight: "800" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: theme.surface,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.border,
  },
  avatarWrap: { position: "relative" },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.surfaceElevated,
  },
  typeDot: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.surface,
  },
  body: { flex: 1, gap: 3 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { color: theme.text, fontSize: 15, fontWeight: "700", flex: 1 },
  time: { color: theme.textMuted, fontSize: 11, fontWeight: "600" },
  event: { color: theme.passenger, fontSize: 12, fontWeight: "600" },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  preview: { color: theme.textSecondary, fontSize: 13, flex: 1 },
  confirmedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: theme.driverBg,
    borderWidth: 1,
    borderColor: theme.driverBorder,
  },
  confirmedPillText: { color: theme.driver, fontSize: 10, fontWeight: "700" },
});
