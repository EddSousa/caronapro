import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { theme, API_URL } from "../src/theme";

type Event = {
  id: string;
  name: string;
  location: string;
  city: string;
  date: string;
  time: string;
  attendees: number;
  image: string;
  category: string;
};

const FILTERS = [
  { key: "today", label: "Hoje" },
  { key: "tomorrow", label: "Amanhã" },
  { key: "next10", label: "Próximos 10 dias" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

export default function Home() {
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("today");
  const [search, setSearch] = useState("");

  const fetchEvents = useCallback(
    async (f: FilterKey, q: string) => {
      try {
        const params = new URLSearchParams({ filter: f });
        if (q) params.append("q", q);
        const res = await fetch(`${API_URL}/events?${params.toString()}`);
        const data = await res.json();
        setEvents(Array.isArray(data) ? data : []);
      } catch (e) {
        console.log("fetch events error", e);
        setEvents([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    setLoading(true);
    fetchEvents(filter, search);
  }, [filter, fetchEvents]);

  useEffect(() => {
    const id = setTimeout(() => fetchEvents(filter, search), 250);
    return () => clearTimeout(id);
  }, [search, filter, fetchEvents]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchEvents(filter, search);
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.text}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Olá, Freelancer</Text>
            <Text style={styles.title}>Para onde vamos hoje?</Text>
          </View>
          <View style={styles.avatar} testID="header-avatar">
            <Feather name="user" size={20} color={theme.text} />
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchBox} testID="search-box">
          <Feather name="search" size={18} color={theme.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar eventos, cidades..."
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
            testID="search-input"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Feather name="x" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.tab, active && styles.tabActive]}
                testID={`filter-${f.key}`}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Section title */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Eventos</Text>
          <Text style={styles.sectionCount}>{events.length}</Text>
        </View>

        {/* Events */}
        {loading ? (
          <ActivityIndicator color={theme.text} style={{ marginTop: 40 }} />
        ) : events.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="calendar" size={36} color={theme.textMuted} />
            <Text style={styles.emptyText}>Nenhum evento encontrado</Text>
          </View>
        ) : (
          events.map((ev) => (
            <TouchableOpacity
              key={ev.id}
              style={styles.eventCard}
              activeOpacity={0.85}
              onPress={() => router.push(`/event/${ev.id}`)}
              testID={`event-card-${ev.id}`}
            >
              <Image source={{ uri: ev.image }} style={styles.eventImage} />
              <View style={styles.eventBody}>
                <View style={styles.categoryPill}>
                  <Text style={styles.categoryText}>{ev.category}</Text>
                </View>
                <Text style={styles.eventName} numberOfLines={2}>
                  {ev.name}
                </Text>
                <View style={styles.eventMetaRow}>
                  <Feather name="map-pin" size={14} color={theme.textSecondary} />
                  <Text style={styles.eventMetaText} numberOfLines={1}>
                    {ev.location}
                  </Text>
                </View>
                <View style={styles.eventMetaRow}>
                  <Feather name="calendar" size={14} color={theme.textSecondary} />
                  <Text style={styles.eventMetaText}>
                    {formatDate(ev.date)} • {ev.time}
                  </Text>
                </View>
                <View style={styles.eventBottom}>
                  <View style={styles.attendeesRow}>
                    <Feather name="users" size={14} color={theme.text} />
                    <Text style={styles.attendeesText}>
                      {ev.attendees.toLocaleString("pt-BR")} pessoas
                    </Text>
                  </View>
                  <View style={styles.viewBtn} testID={`view-rides-${ev.id}`}>
                    <Text style={styles.viewBtnText}>Ver caronas</Text>
                    <Feather name="arrow-right" size={14} color={theme.bg} />
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 24, paddingBottom: 40 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  greeting: { color: theme.textSecondary, fontSize: 14, marginBottom: 4 },
  title: {
    color: theme.text,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.border,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surfaceElevated,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 20,
  },
  searchInput: { flex: 1, color: theme.text, fontSize: 15, padding: 0 },
  tabsRow: { gap: 8, paddingBottom: 8 },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
  },
  tabActive: { backgroundColor: theme.text, borderColor: theme.text },
  tabText: { color: theme.textSecondary, fontSize: 14, fontWeight: "600" },
  tabTextActive: { color: theme.bg },
  sectionRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    color: theme.text,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  sectionCount: { color: theme.textMuted, fontSize: 14, fontWeight: "600" },
  empty: { alignItems: "center", marginTop: 40, gap: 12 },
  emptyText: { color: theme.textSecondary, fontSize: 14 },
  eventCard: {
    backgroundColor: theme.surface,
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  eventImage: { width: "100%", height: 150, backgroundColor: theme.surfaceElevated },
  eventBody: { padding: 20, gap: 8 },
  categoryPill: {
    alignSelf: "flex-start",
    backgroundColor: theme.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 4,
  },
  categoryText: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  eventName: {
    color: theme.text,
    fontSize: 19,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  eventMetaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  eventMetaText: { color: theme.textSecondary, fontSize: 13, flex: 1 },
  eventBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  attendeesRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  attendeesText: { color: theme.text, fontSize: 13, fontWeight: "600" },
  viewBtn: {
    backgroundColor: theme.text,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  viewBtnText: { color: theme.bg, fontSize: 13, fontWeight: "700" },
});
