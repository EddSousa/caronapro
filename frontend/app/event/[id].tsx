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
import { useLocalSearchParams, useRouter } from "expo-router";
import { theme, API_URL } from "../../src/theme";

type EventT = {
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

type Ride = {
  id: string;
  event_id: string;
  user_id: string;
  user_name: string;
  user_photo: string;
  user_rating: number;
  type: "driver" | "passenger";
  location: string;
  time: string;
  seats: number | null;
  price: number | null;
  ride_type: "one_way" | "round_trip";
  notes: string;
  flexible_pickup: boolean;
  confirmed: boolean;
};

const RIDE_FILTERS = [
  { key: "all", label: "Todos", icon: "list" as const },
  { key: "driver", label: "Oferecendo", icon: "navigation" as const },
  { key: "passenger", label: "Procurando", icon: "user" as const },
];

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [event, setEvent] = useState<EventT | null>(null);
  const [rides, setRides] = useState<Ride[]>([]);
  const [filter, setFilter] = useState<"all" | "driver" | "passenger">("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [evRes, ridesRes] = await Promise.all([
        fetch(`${API_URL}/events/${id}`),
        fetch(`${API_URL}/rides?event_id=${id}`),
      ]);
      const ev = await evRes.json();
      const rd = await ridesRes.json();
      setEvent(ev);
      setRides(Array.isArray(rd) ? rd : []);
    } catch (e) {
      console.log("event load error", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = rides.filter((r) =>
    filter === "all" ? true : r.type === filter
  );

  const formatDate = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={theme.text} style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  if (!event) return null;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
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
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            testID="back-button"
          >
            <Feather name="arrow-left" size={20} color={theme.text} />
          </TouchableOpacity>
          <Text style={styles.headerLabel}>Evento</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Hero */}
        <View style={styles.hero}>
          <Image source={{ uri: event.image }} style={styles.heroImg} />
          <View style={styles.heroOverlay} />
          <View style={styles.heroContent}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryText}>{event.category}</Text>
            </View>
            <Text style={styles.eventTitle}>{event.name}</Text>
            <View style={styles.metaRow}>
              <Feather name="map-pin" size={14} color={theme.text} />
              <Text style={styles.metaText}>{event.location}</Text>
            </View>
            <View style={styles.metaRow}>
              <Feather name="calendar" size={14} color={theme.text} />
              <Text style={styles.metaText}>
                {formatDate(event.date)} • {event.time}
              </Text>
            </View>
          </View>
        </View>

        {/* Action buttons */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: theme.driver }]}
            activeOpacity={0.85}
            onPress={() =>
              router.push(`/event/${event.id}/create-ride?type=driver`)
            }
            testID="offer-ride-btn"
          >
            <Feather name="navigation" size={18} color="#062E22" />
            <View>
              <Text style={[styles.actionTitle, { color: "#062E22" }]}>
                Oferecer
              </Text>
              <Text style={[styles.actionSub, { color: "#0B4A36" }]}>
                Carona
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: theme.passenger }]}
            activeOpacity={0.85}
            onPress={() =>
              router.push(`/event/${event.id}/create-ride?type=passenger`)
            }
            testID="find-ride-btn"
          >
            <Feather name="user" size={18} color="#0B1E3F" />
            <View>
              <Text style={[styles.actionTitle, { color: "#0B1E3F" }]}>
                Procurar
              </Text>
              <Text style={[styles.actionSub, { color: "#13315C" }]}>
                Carona
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Filter toggle */}
        <View style={styles.toggleWrap} testID="ride-filter-toggle">
          {RIDE_FILTERS.map((f) => {
            const active = filter === f.key;
            const accent =
              f.key === "driver"
                ? theme.driver
                : f.key === "passenger"
                ? theme.passenger
                : theme.text;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setFilter(f.key as any)}
                style={[
                  styles.toggleBtn,
                  active && {
                    backgroundColor: accent,
                  },
                ]}
                testID={`ride-filter-${f.key}`}
              >
                <Feather
                  name={f.icon}
                  size={14}
                  color={active ? theme.bg : theme.textSecondary}
                />
                <Text
                  style={[
                    styles.toggleText,
                    active && { color: theme.bg, fontWeight: "700" },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Rides */}
        <View style={styles.ridesHeader}>
          <Text style={styles.ridesTitle}>
            {filtered.length} {filtered.length === 1 ? "carona" : "caronas"}
          </Text>
        </View>

        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="inbox" size={36} color={theme.textMuted} />
            <Text style={styles.emptyText}>
              Nenhuma carona ainda. Seja o primeiro!
            </Text>
          </View>
        ) : (
          filtered.map((r) => <RideCard key={r.id} ride={r} router={router} />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function RideCard({ ride, router }: { ride: Ride; router: any }) {
  const isDriver = ride.type === "driver";
  const accent = isDriver ? theme.driver : theme.passenger;
  const bg = isDriver ? theme.driverBg : theme.passengerBg;
  const border = isDriver ? theme.driverBorder : theme.passengerBorder;

  return (
    <View
      style={[styles.rideCard, { backgroundColor: bg, borderColor: border }]}
      testID={`ride-card-${ride.id}`}
    >
      {/* Type badge */}
      <View style={styles.rideTopRow}>
        <View
          style={[
            styles.typeBadge,
            { backgroundColor: accent },
          ]}
        >
          <Feather
            name={isDriver ? "navigation" : "user"}
            size={11}
            color={isDriver ? "#062E22" : "#0B1E3F"}
          />
          <Text
            style={[
              styles.typeBadgeText,
              { color: isDriver ? "#062E22" : "#0B1E3F" },
            ]}
          >
            {isDriver ? "OFERECENDO" : "PROCURANDO"}
          </Text>
        </View>
        <View style={styles.timeBadge}>
          <Feather name="clock" size={11} color={theme.textSecondary} />
          <Text style={styles.timeBadgeText}>{ride.time}</Text>
        </View>
      </View>

      {/* User row */}
      <View style={styles.userRow}>
        <Image source={{ uri: ride.user_photo }} style={styles.userPhoto} />
        <View style={{ flex: 1 }}>
          <Text style={styles.userName}>{ride.user_name}</Text>
          <View style={styles.ratingRow}>
            <Feather name="star" size={12} color="#FBBF24" />
            <Text style={styles.ratingText}>{ride.user_rating.toFixed(1)}</Text>
            <Text style={styles.dotSep}>•</Text>
            <Text style={styles.tripType}>
              {ride.ride_type === "round_trip" ? "Ida e volta" : "Só ida"}
            </Text>
          </View>
        </View>
      </View>

      {/* Location */}
      <View style={styles.detailRow}>
        <Feather name="map-pin" size={14} color={theme.textSecondary} />
        <Text style={styles.detailText}>{ride.location}</Text>
      </View>

      {/* Driver info: seats + price */}
      {isDriver ? (
        <View style={styles.detailRow}>
          <View style={styles.infoChip}>
            <Feather name="users" size={12} color={theme.text} />
            <Text style={styles.infoChipText}>
              {ride.seats} {ride.seats === 1 ? "vaga" : "vagas"}
            </Text>
          </View>
          {ride.price != null && (
            <View style={styles.infoChip}>
              <Feather name="dollar-sign" size={12} color={theme.text} />
              <Text style={styles.infoChipText}>
                R$ {ride.price.toFixed(2).replace(".", ",")}
              </Text>
            </View>
          )}
        </View>
      ) : (
        ride.flexible_pickup && (
          <View style={styles.detailRow}>
            <View style={styles.infoChip}>
              <Feather name="map" size={12} color={theme.text} />
              <Text style={styles.infoChipText}>Local flexível</Text>
            </View>
          </View>
        )
      )}

      {/* Notes */}
      {!!ride.notes && (
        <Text style={styles.notes} numberOfLines={2}>
          “{ride.notes}”
        </Text>
      )}

      {/* CTA */}
      <TouchableOpacity
        style={[styles.ctaBtn, { backgroundColor: accent }]}
        onPress={() => router.push(`/chat/${ride.id}`)}
        testID={`ride-cta-${ride.id}`}
      >
        <Feather
          name="message-circle"
          size={15}
          color={isDriver ? "#062E22" : "#0B1E3F"}
        />
        <Text
          style={[
            styles.ctaText,
            { color: isDriver ? "#062E22" : "#0B1E3F" },
          ]}
        >
          {isDriver ? "Solicitar vaga" : "Oferecer carona"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 24, paddingBottom: 40 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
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
  headerLabel: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  hero: {
    height: 180,
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 16,
    backgroundColor: theme.surface,
  },
  heroImg: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  heroContent: { flex: 1, padding: 20, justifyContent: "flex-end", gap: 6 },
  categoryPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 4,
  },
  categoryText: {
    color: theme.text,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  eventTitle: {
    color: theme.text,
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { color: theme.text, fontSize: 13 },
  actionsRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 18,
    borderRadius: 20,
  },
  actionTitle: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  actionSub: { fontSize: 12, fontWeight: "600" },
  toggleWrap: {
    flexDirection: "row",
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 16,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  toggleText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  ridesHeader: { marginBottom: 12 },
  ridesTitle: { color: theme.text, fontSize: 18, fontWeight: "700" },
  empty: { alignItems: "center", marginTop: 40, gap: 12 },
  emptyText: { color: theme.textSecondary, fontSize: 14, textAlign: "center" },
  rideCard: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
    gap: 12,
  },
  rideTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  typeBadgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  timeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: theme.surfaceElevated,
  },
  timeBadgeText: { color: theme.textSecondary, fontSize: 12, fontWeight: "600" },
  userRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  userPhoto: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.surfaceElevated,
  },
  userName: { color: theme.text, fontSize: 15, fontWeight: "700" },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  ratingText: { color: theme.text, fontSize: 12, fontWeight: "600" },
  dotSep: { color: theme.textMuted, fontSize: 12 },
  tripType: { color: theme.textSecondary, fontSize: 12 },
  detailRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  detailText: { color: theme.text, fontSize: 14, flex: 1 },
  infoChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: theme.surfaceElevated,
  },
  infoChipText: { color: theme.text, fontSize: 12, fontWeight: "600" },
  notes: {
    color: theme.textSecondary,
    fontSize: 13,
    fontStyle: "italic",
    lineHeight: 19,
  },
  ctaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 4,
  },
  ctaText: { fontSize: 14, fontWeight: "800", letterSpacing: -0.2 },
});
