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
import { useRouter, useFocusEffect } from "expo-router";
import { theme, API_URL } from "../src/theme";
import { getProfile, isProfileComplete, Profile } from "../src/profile";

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
  popularity: "popular" | "medio" | "modesto";
  attendee_avatars: string[];
};

const FILTERS = [
  { key: "today", label: "Hoje" },
  { key: "tomorrow", label: "Amanhã" },
  { key: "next10", label: "Próximos 10 dias" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

const POP_STYLES: Record<string, { bg: string; color: string; label: string }> = {
  popular: { bg: "#10B981", color: "#042F21", label: "POPULAR" },
  medio: { bg: "#3B82F6", color: "#0B1E3F", label: "MÉDIO" },
  modesto: { bg: "#D97706", color: "#3A1E05", label: "MODESTO" },
};

export default function Home() {
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("today");
  const [search, setSearch] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);

  useFocusEffect(
    useCallback(() => {
      getProfile().then((p) => {
        setProfile(p);
        if (!isProfileComplete(p)) {
          // first time: prompt profile setup
          router.replace("/perfil?first=1");
        }
      });
    }, [router])
  );

  const fetchEvents = useCallback(async (f: FilterKey, q: string) => {
    try {
      const params = new URLSearchParams({ filter: f });
      if (q) params.append("q", q);
      const res = await fetch(`${API_URL}/events?${params.toString()}`);
      const data = await res.json();
      setEvents(Array.isArray(data) ? data : []);
    } catch (e) {
      setEvents([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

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
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });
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
        {/* Brand header */}
        <View style={styles.brandRow}>
          <View style={styles.brandLeft}>
            <View style={styles.logoWrap}>
              <View style={styles.logoBadge}>
                <Feather name="users" size={18} color={theme.text} />
              </View>
              <View style={[styles.logoBadge, styles.logoBadgeCar]}>
                <Feather name="navigation" size={16} color={theme.driver} />
              </View>
            </View>
            <Text style={styles.brandText}>
              <Text style={{ color: theme.text }}>Carona</Text>
              <Text style={{ color: theme.passenger }}>Pro</Text>
            </Text>
          </View>
          <TouchableOpacity
            style={styles.bellBtn}
            testID="notifications-btn"
            activeOpacity={0.8}
          >
            <Feather name="bell" size={18} color={theme.text} />
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>3</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchWrapRow}>
          <View style={styles.searchBox} testID="search-box">
            <Feather name="search" size={16} color={theme.textSecondary} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar evento ou local"
              placeholderTextColor={theme.textMuted}
              style={styles.searchInput}
              testID="search-input"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Feather name="x" size={16} color={theme.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={styles.filterSide} testID="filter-side-btn">
            <Feather name="sliders" size={16} color={theme.text} />
          </TouchableOpacity>
        </View>

        {/* Filter tabs */}
        <View style={styles.tabsRow}>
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
          <TouchableOpacity style={styles.calBtn} testID="calendar-btn">
            <Feather name="calendar" size={16} color={theme.text} />
          </TouchableOpacity>
        </View>

        {/* Section header */}
        <View style={styles.sectionRow}>
          <View style={styles.sectionTitleWrap}>
            <View style={styles.sectionIcon}>
              <Feather name="calendar" size={13} color={theme.driver} />
            </View>
            <Text style={styles.sectionTitle}>Próximos eventos</Text>
          </View>
          <TouchableOpacity testID="see-all-btn">
            <Text style={styles.seeAll}>Ver todos</Text>
          </TouchableOpacity>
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
          events.map((ev) => {
            const pop = POP_STYLES[ev.popularity] || POP_STYLES.medio;
            const extra = Math.max(0, ev.attendees - 3);
            return (
              <TouchableOpacity
                key={ev.id}
                style={styles.eventCard}
                activeOpacity={0.85}
                onPress={() => router.push(`/event/${ev.id}`)}
                testID={`event-card-${ev.id}`}
              >
                <Image source={{ uri: ev.image }} style={styles.eventImg} />
                <View style={styles.eventBody}>
                  <View style={styles.eventTopRow}>
                    <Text style={styles.eventName} numberOfLines={1}>
                      {ev.name}
                    </Text>
                    <View style={[styles.popPill, { backgroundColor: pop.bg }]}>
                      <Text style={[styles.popText, { color: pop.color }]}>
                        {pop.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <Feather name="calendar" size={12} color={theme.passenger} />
                    <Text style={styles.metaText}>
                      {formatDate(ev.date)} • {ev.time}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Feather name="map-pin" size={12} color={theme.driver} />
                    <Text style={styles.metaText} numberOfLines={2}>
                      {ev.location}
                    </Text>
                  </View>

                  <View style={styles.bottomRow}>
                    <View style={styles.avatarStack}>
                      {(ev.attendee_avatars || []).slice(0, 3).map((a, i) => (
                        <Image
                          key={i}
                          source={{ uri: a }}
                          style={[styles.avatar, { marginLeft: i === 0 ? 0 : -10 }]}
                        />
                      ))}
                      {extra > 0 && (
                        <View style={[styles.avatarMore]}>
                          <Text style={styles.avatarMoreText}>+{extra}</Text>
                        </View>
                      )}
                      <Text style={styles.goingText}>
                        {ev.attendees} indo
                      </Text>
                    </View>
                    <View style={styles.viewBtn} testID={`view-rides-${ev.id}`}>
                      <Text style={styles.viewBtnText}>Ver caronas</Text>
                      <Feather name="chevron-right" size={12} color={theme.passenger} />
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        {/* Promo banner */}
        <View style={styles.promoCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.promoTitle}>Vá junto.</Text>
            <Text style={[styles.promoTitle, { color: theme.driver }]}>
              Chegue melhor.
            </Text>
            <Text style={styles.promoSub}>
              Encontre ou ofereça caronas para os melhores eventos.
            </Text>
          </View>
          <View style={styles.promoIcon}>
            <Feather name="truck" size={44} color={theme.passenger} />
          </View>
        </View>
      </ScrollView>

      {/* Bottom tab bar */}
      <View style={styles.bottomBar}>
        <TabItem icon="calendar" label="Eventos" active onPress={() => {}} />
        <TabItem
          icon="navigation"
          label="Caronas"
          onPress={() => router.push("/")}
        />
        <TabItem
          icon="message-circle"
          label="Mensagens"
          dot
          onPress={() => router.push("/conversas")}
        />
        <TabItem icon="user" label="Perfil" onPress={() => router.push("/perfil")} />
      </View>
    </SafeAreaView>
  );
}

function TabItem({
  icon,
  label,
  active,
  dot,
  onPress,
}: {
  icon: any;
  label: string;
  active?: boolean;
  dot?: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.tabItem}
      activeOpacity={0.7}
      onPress={onPress}
      testID={`tab-${label.toLowerCase()}`}
    >
      <View>
        <Feather
          name={icon}
          size={20}
          color={active ? theme.driver : theme.textSecondary}
        />
        {dot && <View style={styles.tabDot} />}
      </View>
      <Text
        style={[
          styles.tabItemLabel,
          active && { color: theme.driver, fontWeight: "700" },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 20, paddingBottom: 100 },
  brandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  brandLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoWrap: {
    width: 44,
    height: 44,
    position: "relative",
  },
  logoBadge: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.driver,
    alignItems: "center",
    justifyContent: "center",
    top: 0,
    left: 0,
  },
  logoBadgeCar: {
    backgroundColor: theme.passenger,
    top: 14,
    left: 14,
    borderWidth: 2,
    borderColor: theme.bg,
  },
  brandText: { fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.border,
  },
  bellBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: theme.driver,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: theme.bg,
  },
  bellBadgeText: { color: "#042F21", fontSize: 10, fontWeight: "800" },
  avatarImg: { width: "100%", height: "100%", borderRadius: 22 },
  searchWrapRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surfaceElevated,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: theme.border,
  },
  searchInput: { flex: 1, color: theme.text, fontSize: 14, padding: 0 },
  filterSide: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.border,
  },
  tabsRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 18,
    alignItems: "center",
  },
  tab: {
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: theme.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: "center",
  },
  tabActive: { backgroundColor: theme.driver, borderColor: theme.driver },
  tabText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  tabTextActive: { color: "#042F21", fontWeight: "800" },
  calBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.border,
  },
  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitleWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: "rgba(16,185,129,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: "700" },
  seeAll: { color: theme.passenger, fontSize: 13, fontWeight: "600" },
  empty: { alignItems: "center", marginTop: 40, gap: 12 },
  emptyText: { color: theme.textSecondary, fontSize: 14 },
  eventCard: {
    flexDirection: "row",
    backgroundColor: theme.surface,
    borderRadius: 18,
    overflow: "hidden",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.border,
  },
  eventImg: { width: 110, height: "100%", backgroundColor: theme.surfaceElevated },
  eventBody: { flex: 1, padding: 12, gap: 6 },
  eventTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  eventName: {
    color: theme.text,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
    flex: 1,
  },
  popPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  popText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.5 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { color: theme.textSecondary, fontSize: 12, flex: 1 },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  avatarStack: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: theme.surface,
    backgroundColor: theme.surfaceElevated,
  },
  avatarMore: {
    marginLeft: -10,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: theme.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.surface,
  },
  avatarMoreText: { color: theme.text, fontSize: 10, fontWeight: "700" },
  goingText: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: "600",
    marginLeft: 8,
  },
  viewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.passengerBorder,
    backgroundColor: theme.passengerBg,
  },
  viewBtnText: { color: theme.passenger, fontSize: 11, fontWeight: "700" },
  promoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#1E3A8A22",
    borderRadius: 18,
    padding: 18,
    marginTop: 16,
    borderWidth: 1,
    borderColor: theme.passengerBorder,
  },
  promoTitle: {
    color: theme.text,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  promoSub: { color: theme.textSecondary, fontSize: 12, marginTop: 6 },
  promoIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.passengerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomBar: {
    flexDirection: "row",
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    paddingTop: 10,
    paddingBottom: 24,
    paddingHorizontal: 8,
  },
  tabItem: { flex: 1, alignItems: "center", gap: 4 },
  tabItemLabel: { color: theme.textSecondary, fontSize: 11, fontWeight: "600" },
  tabDot: {
    position: "absolute",
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.passenger,
  },
});
