import { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Image,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { theme, API_URL, WS_URL } from "../../src/theme";
import { getProfile, Profile } from "../../src/profile";

type Msg = {
  id: string;
  ride_id: string;
  user_id: string;
  user_name: string;
  text: string;
  timestamp: string;
  is_system: boolean;
};

type Ride = {
  id: string;
  user_name: string;
  user_photo: string;
  user_rating: number;
  user_phone?: string;
  type: "driver" | "passenger";
  location: string;
  time: string;
  seats: number | null;
  price: number | null;
  ride_type: string;
  confirmed: boolean;
};

export default function ChatScreen() {
  const { rideId } = useLocalSearchParams<{ rideId: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ride, setRide] = useState<Ride | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const listRef = useRef<FlatList>(null);

  const loadInitial = useCallback(async () => {
    try {
      const [rideRes, msgsRes] = await Promise.all([
        fetch(`${API_URL}/rides/${rideId}`),
        fetch(`${API_URL}/chat/${rideId}/messages`),
      ]);
      const r = await rideRes.json();
      const m = await msgsRes.json();
      setRide(r);
      setMessages(Array.isArray(m) ? m : []);
    } catch (e) {
      console.log("chat load error", e);
    } finally {
      setLoading(false);
    }
  }, [rideId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  // WebSocket connection
  useEffect(() => {
    if (!rideId) return;
    const url = `${WS_URL}/chat/${rideId}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);
    ws.onmessage = (e) => {
      try {
        const msg: Msg = JSON.parse(e.data);
        setMessages((prev) => {
          if (prev.some((p) => p.id === msg.id)) return prev;
          return [...prev, msg];
        });
      } catch {}
    };

    return () => {
      ws.close();
    };
  }, [rideId]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    }
  }, [messages]);

  const sendMessage = () => {
    const t = text.trim();
    if (!t) return;
    if (!profile || !profile.name) {
      Alert.alert("Perfil necessário", "Configure seu nome no perfil para enviar mensagens.", [
        { text: "Cancelar", style: "cancel" },
        { text: "Ir ao perfil", onPress: () => router.push("/perfil") },
      ]);
      return;
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ user_id: profile.id, user_name: profile.name, text: t })
      );
      setText("");
    } else {
      Alert.alert("Sem conexão", "Tentando reconectar ao chat...");
    }
  };

  const openWhatsApp = () => {
    if (!ride?.user_phone) return;
    const digits = ride.user_phone.replace(/\D/g, "");
    const phone = digits.startsWith("55") ? digits : `55${digits}`;
    const msg = encodeURIComponent(
      `Oi ${ride.user_name}! Vi sua carona no CaronaPro para ${ride.location} às ${ride.time}.`
    );
    Linking.openURL(`https://wa.me/${phone}?text=${msg}`).catch(() =>
      Alert.alert("Erro", "Não foi possível abrir o WhatsApp.")
    );
  };

  const confirmRide = async () => {
    setConfirming(true);
    try {
      await fetch(`${API_URL}/chat/${rideId}/confirm`, { method: "POST" });
      setRide((r) => (r ? { ...r, confirmed: true } : r));
    } catch (e) {
      Alert.alert("Erro", "Falha ao confirmar carona.");
    } finally {
      setConfirming(false);
    }
  };

  if (loading || !ride) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={theme.text} style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  const isDriver = ride.type === "driver";
  const accent = isDriver ? theme.driver : theme.passenger;
  const accentDark = isDriver ? "#062E22" : "#0B1E3F";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            testID="back-button"
          >
            <Feather name="arrow-left" size={20} color={theme.text} />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Image source={{ uri: ride.user_photo }} style={styles.headerAvatar} />
            <View style={{ flex: 1 }}>
              <Text style={styles.headerName} numberOfLines={1}>
                {ride.user_name}
              </Text>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: connected ? theme.driver : theme.error },
                  ]}
                />
                <Text style={styles.statusText}>
                  {connected ? "Online" : "Conectando..."}
                </Text>
              </View>
            </View>
          </View>
          <View
            style={[
              styles.typePill,
              {
                backgroundColor: isDriver ? theme.driverBg : theme.passengerBg,
                borderColor: isDriver
                  ? theme.driverBorder
                  : theme.passengerBorder,
              },
            ]}
          >
            <Feather
              name={isDriver ? "navigation" : "user"}
              size={11}
              color={accent}
            />
          </View>
          {!!ride.user_phone && (
            <TouchableOpacity
              style={styles.waBtn}
              onPress={openWhatsApp}
              testID="whatsapp-btn"
            >
              <Feather name="phone" size={14} color="#042F21" />
            </TouchableOpacity>
          )}
        </View>

        {/* Ride summary */}
        <View
          style={[
            styles.summary,
            {
              backgroundColor: isDriver ? theme.driverBg : theme.passengerBg,
              borderColor: isDriver
                ? theme.driverBorder
                : theme.passengerBorder,
            },
          ]}
        >
          <View style={styles.summaryRow}>
            <Feather name="map-pin" size={13} color={theme.textSecondary} />
            <Text style={styles.summaryText} numberOfLines={1}>
              {ride.location}
            </Text>
            <Feather name="clock" size={13} color={theme.textSecondary} />
            <Text style={styles.summaryText}>{ride.time}</Text>
          </View>
          {isDriver && ride.price != null && (
            <Text style={[styles.priceTag, { color: accent }]}>
              R$ {ride.price.toFixed(2).replace(".", ",")} •{" "}
              {ride.seats} {ride.seats === 1 ? "vaga" : "vagas"}
            </Text>
          )}
        </View>

        {/* Messages */}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.messagesList}
          renderItem={({ item }) => {
            if (item.is_system) {
              return (
                <View style={styles.systemMsg}>
                  <Feather name="check-circle" size={14} color={theme.driver} />
                  <Text style={styles.systemText}>{item.text}</Text>
                </View>
              );
            }
            const mine = profile && item.user_id === profile.id;
            return (
              <View
                style={[
                  styles.msgRow,
                  mine ? styles.msgRowMine : styles.msgRowTheirs,
                ]}
              >
                <View
                  style={[
                    styles.msgBubble,
                    mine
                      ? { backgroundColor: accent }
                      : styles.msgBubbleTheirs,
                  ]}
                >
                  <Text
                    style={[
                      styles.msgText,
                      mine && { color: accentDark },
                    ]}
                  >
                    {item.text}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="message-circle" size={32} color={theme.textMuted} />
              <Text style={styles.emptyText}>
                Inicie a conversa para combinar a carona
              </Text>
            </View>
          }
        />

        {/* Confirm bar */}
        {!ride.confirmed ? (
          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: accent }]}
            onPress={confirmRide}
            disabled={confirming}
            testID="confirm-ride"
          >
            {confirming ? (
              <ActivityIndicator color={accentDark} />
            ) : (
              <>
                <Feather name="check-circle" size={16} color={accentDark} />
                <Text style={[styles.confirmText, { color: accentDark }]}>
                  Confirmar carona
                </Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.confirmedBar}>
            <Feather name="check-circle" size={16} color={theme.driver} />
            <Text style={styles.confirmedText}>Carona confirmada</Text>
          </View>
        )}

        {/* Input */}
        <View style={styles.inputBar}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Mensagem..."
            placeholderTextColor={theme.textMuted}
            style={styles.input}
            multiline
            testID="message-input"
            onSubmitEditing={sendMessage}
            returnKeyType="send"
            blurOnSubmit={false}
          />
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: accent }]}
            onPress={sendMessage}
            testID="send-message"
          >
            <Feather name="send" size={16} color={accentDark} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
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
  headerInfo: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.surfaceElevated,
  },
  headerName: { color: theme.text, fontSize: 15, fontWeight: "700" },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { color: theme.textSecondary, fontSize: 11 },
  typePill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  summary: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  summaryText: { color: theme.text, fontSize: 12, fontWeight: "600" },
  priceTag: { fontSize: 13, fontWeight: "700" },
  messagesList: { padding: 16, gap: 8, flexGrow: 1 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 60,
  },
  emptyText: { color: theme.textSecondary, fontSize: 13, textAlign: "center" },
  msgRow: { flexDirection: "row", marginVertical: 3 },
  msgRowMine: { justifyContent: "flex-end" },
  msgRowTheirs: { justifyContent: "flex-start" },
  msgBubble: {
    maxWidth: "80%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  msgBubbleTheirs: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
  },
  msgText: { color: theme.text, fontSize: 14, lineHeight: 20 },
  systemMsg: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: theme.driverBg,
    borderRadius: 999,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: theme.driverBorder,
  },
  systemText: { color: theme.driver, fontSize: 12, fontWeight: "700" },
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  confirmText: { fontSize: 14, fontWeight: "800" },
  confirmedBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: theme.driverBg,
    borderWidth: 1,
    borderColor: theme.driverBorder,
  },
  confirmedText: { color: theme.driver, fontSize: 14, fontWeight: "800" },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    paddingBottom: Platform.OS === "ios" ? 10 : 16,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    backgroundColor: theme.bg,
  },
  input: {
    flex: 1,
    backgroundColor: theme.surfaceElevated,
    color: theme.text,
    fontSize: 15,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.border,
    maxHeight: 100,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
