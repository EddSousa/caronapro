import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { theme, API_URL } from "../../../src/theme";
import { getProfile, isProfileComplete, Profile } from "../../../src/profile";

export default function CreateRide() {
  const router = useRouter();
  const { id, type: typeParam } = useLocalSearchParams<{
    id: string;
    type?: string;
  }>();
  const isDriver = typeParam === "driver";
  const accent = isDriver ? theme.driver : theme.passenger;
  const accentDark = isDriver ? "#062E22" : "#0B1E3F";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [location, setLocation] = useState("");
  const [time, setTime] = useState("");
  const [seats, setSeats] = useState("");
  const [price, setPrice] = useState("");
  const [rideType, setRideType] = useState<"one_way" | "round_trip">("one_way");
  const [notes, setNotes] = useState("");
  const [flexible, setFlexible] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getProfile().then(setProfile);
  }, []);

  const validate = () => {
    if (!profile || !isProfileComplete(profile))
      return "Configure seu perfil antes de publicar.";
    if (!location.trim()) return "Informe o local de partida.";
    if (!time.trim()) return "Informe o horário.";
    if (isDriver) {
      if (!seats || isNaN(Number(seats)) || Number(seats) < 1)
        return "Informe a quantidade de vagas.";
      if (!price || isNaN(Number(price.replace(",", "."))))
        return "Informe o valor por pessoa.";
    }
    return null;
  };

  const submit = async () => {
    const err = validate();
    if (err) {
      const needsProfile = !profile || !isProfileComplete(profile);
      const buttons: any = needsProfile
        ? [
            { text: "Cancelar", style: "cancel" },
            { text: "Ir ao perfil", onPress: () => router.push("/perfil") },
          ]
        : [{ text: "OK" }];
      Alert.alert("Atenção", err, buttons);
      return;
    }
    setSubmitting(true);
    try {
      const payload: any = {
        event_id: id,
        type: isDriver ? "driver" : "passenger",
        location: location.trim(),
        time: time.trim(),
        ride_type: rideType,
        notes: notes.trim(),
        flexible_pickup: flexible,
        user_id: profile!.id,
        user_name: profile!.name,
        user_photo: profile!.photo,
        user_phone: profile!.phone,
      };
      if (isDriver) {
        payload.seats = Number(seats);
        payload.price = Number(price.replace(",", "."));
      }
      const res = await fetch(`${API_URL}/rides`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Falha ao criar carona");
      // Navigate back immediately (Alert callbacks don't fire reliably on RN Web)
      setSubmitting(false);
      router.back();
      return;
    } catch (e: any) {
      Alert.alert("Erro", e.message || "Erro ao publicar.");
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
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
            <Text style={styles.headerLabel}>
              {isDriver ? "Oferecer carona" : "Procurar carona"}
            </Text>
            <View style={{ width: 40 }} />
          </View>

          {/* Type indicator */}
          <View
            style={[
              styles.typeCard,
              {
                backgroundColor: isDriver ? theme.driverBg : theme.passengerBg,
                borderColor: isDriver
                  ? theme.driverBorder
                  : theme.passengerBorder,
              },
            ]}
          >
            <View style={[styles.typeIcon, { backgroundColor: accent }]}>
              <Feather
                name={isDriver ? "navigation" : "user"}
                size={18}
                color={accentDark}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.typeTitle}>
                {isDriver ? "Você está oferecendo" : "Você está procurando"}
              </Text>
              <Text style={styles.typeSub}>
                {isDriver
                  ? "Compartilhe sua viagem com freelancers do evento"
                  : "Encontre alguém indo para o evento"}
              </Text>
            </View>
          </View>

          {/* Form */}
          <Field
            icon="map-pin"
            label="Local de partida"
            value={location}
            onChange={setLocation}
            placeholder="Ex: Pinheiros - SP"
            testID="input-location"
          />
          <Field
            icon="clock"
            label="Horário"
            value={time}
            onChange={setTime}
            placeholder="Ex: 18:30"
            testID="input-time"
          />

          {isDriver && (
            <>
              <Field
                icon="users"
                label="Vagas disponíveis"
                value={seats}
                onChange={setSeats}
                placeholder="Ex: 3"
                keyboardType="number-pad"
                testID="input-seats"
              />
              <Field
                icon="dollar-sign"
                label="Valor por pessoa (R$)"
                value={price}
                onChange={setPrice}
                placeholder="Ex: 45,00"
                keyboardType="decimal-pad"
                testID="input-price"
              />
            </>
          )}

          {/* Ride type */}
          <Text style={styles.fieldLabel}>Tipo de viagem</Text>
          <View style={styles.toggleWrap}>
            {[
              { key: "one_way", label: "Só ida", icon: "arrow-right" as const },
              {
                key: "round_trip",
                label: "Ida e volta",
                icon: "repeat" as const,
              },
            ].map((opt) => {
              const active = rideType === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[
                    styles.toggleBtn,
                    active && {
                      backgroundColor: accent,
                    },
                  ]}
                  onPress={() => setRideType(opt.key as any)}
                  testID={`ridetype-${opt.key}`}
                >
                  <Feather
                    name={opt.icon}
                    size={14}
                    color={active ? accentDark : theme.textSecondary}
                  />
                  <Text
                    style={[
                      styles.toggleText,
                      active && { color: accentDark, fontWeight: "800" },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Flexible pickup (passenger only) */}
          {!isDriver && (
            <TouchableOpacity
              style={[
                styles.checkRow,
                flexible && {
                  borderColor: accent,
                  backgroundColor: theme.passengerBg,
                },
              ]}
              onPress={() => setFlexible(!flexible)}
              testID="toggle-flexible"
            >
              <View
                style={[
                  styles.checkbox,
                  flexible && { backgroundColor: accent, borderColor: accent },
                ]}
              >
                {flexible && (
                  <Feather name="check" size={14} color={accentDark} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.checkTitle}>Local flexível</Text>
                <Text style={styles.checkSub}>
                  Posso ser pego em locais próximos
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Notes */}
          <Text style={styles.fieldLabel}>Observações (opcional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Detalhes adicionais sobre a viagem..."
            placeholderTextColor={theme.textMuted}
            multiline
            numberOfLines={3}
            style={[styles.input, styles.textarea]}
            testID="input-notes"
          />

          {/* Submit */}
          <TouchableOpacity
            style={[
              styles.submitBtn,
              { backgroundColor: accent },
              submitting && { opacity: 0.6 },
            ]}
            onPress={submit}
            disabled={submitting}
            testID="submit-ride"
          >
            {submitting ? (
              <ActivityIndicator color={accentDark} />
            ) : (
              <>
                <Feather name="send" size={16} color={accentDark} />
                <Text style={[styles.submitText, { color: accentDark }]}>
                  Publicar
                </Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  icon,
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  testID,
}: {
  icon: any;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  keyboardType?: any;
  testID?: string;
}) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <Feather name={icon} size={16} color={theme.textSecondary} />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={theme.textMuted}
          keyboardType={keyboardType}
          style={styles.inputText}
          testID={testID}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 24, paddingBottom: 60 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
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
    color: theme.text,
    fontSize: 16,
    fontWeight: "700",
  },
  typeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 24,
  },
  typeIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  typeTitle: { color: theme.text, fontSize: 15, fontWeight: "700" },
  typeSub: { color: theme.textSecondary, fontSize: 12, marginTop: 2 },
  fieldLabel: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 4,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: theme.surfaceElevated,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  inputText: { flex: 1, color: theme.text, fontSize: 15, padding: 0 },
  input: {
    backgroundColor: theme.surfaceElevated,
    borderRadius: 14,
    padding: 14,
    color: theme.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: theme.border,
  },
  textarea: { minHeight: 90, textAlignVertical: "top", marginBottom: 20 },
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
    paddingVertical: 11,
    borderRadius: 10,
  },
  toggleText: { color: theme.textSecondary, fontSize: 13, fontWeight: "600" },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: theme.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 16,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkTitle: { color: theme.text, fontSize: 14, fontWeight: "600" },
  checkSub: { color: theme.textSecondary, fontSize: 12, marginTop: 2 },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 12,
  },
  submitText: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
});
