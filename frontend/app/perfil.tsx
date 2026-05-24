import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { theme } from "../src/theme";
import { getProfile, saveProfile, Profile } from "../src/profile";

export default function PerfilScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ first?: string }>();
  const isFirstSetup = params.first === "1";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickingPhoto, setPickingPhoto] = useState(false);

  useEffect(() => {
    getProfile().then(setProfile);
  }, []);

  const pickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        if (!perm.canAskAgain) {
          Alert.alert(
            "Permissão necessária",
            "Permita acesso às fotos nas configurações do dispositivo.",
            [
              { text: "Cancelar", style: "cancel" },
              { text: "Abrir Configurações", onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert("Permissão necessária", "Permita acesso às fotos para escolher uma foto de perfil.");
        }
        return;
      }
      setPickingPhoto(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        base64: true,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        const uri = asset.base64
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri;
        setProfile((p) => (p ? { ...p, photo: uri } : p));
      }
    } catch (e: any) {
      Alert.alert("Erro", "Não foi possível selecionar a foto.");
    } finally {
      setPickingPhoto(false);
    }
  };

  const formatPhone = (s: string) => {
    const digits = s.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  const save = async () => {
    if (!profile) return;
    if (!profile.name || profile.name.trim().length < 2) {
      Alert.alert("Nome obrigatório", "Por favor, informe seu nome.");
      return;
    }
    setSaving(true);
    try {
      await saveProfile({ ...profile, name: profile.name.trim() });
      router.replace("/");
    } catch (e) {
      Alert.alert("Erro", "Não foi possível salvar o perfil.");
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={theme.text} style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            {!isFirstSetup ? (
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => router.back()}
                testID="back-button"
              >
                <Feather name="arrow-left" size={20} color={theme.text} />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 40 }} />
            )}
            <Text style={styles.title}>
              {isFirstSetup ? "Bem-vindo!" : "Meu perfil"}
            </Text>
            <View style={{ width: 40 }} />
          </View>

          {isFirstSetup && (
            <Text style={styles.welcomeSub}>
              Antes de começar, configure seu perfil para que outras pessoas
              possam te encontrar.
            </Text>
          )}

          {/* Photo */}
          <View style={styles.photoWrap}>
            <TouchableOpacity
              style={styles.photoCircle}
              onPress={pickPhoto}
              activeOpacity={0.85}
              testID="photo-picker"
            >
              {pickingPhoto ? (
                <ActivityIndicator color={theme.text} />
              ) : profile.photo ? (
                <Image source={{ uri: profile.photo }} style={styles.photo} />
              ) : (
                <Feather name="camera" size={32} color={theme.textSecondary} />
              )}
              <View style={styles.photoBadge}>
                <Feather name="edit-2" size={12} color="#042F21" />
              </View>
            </TouchableOpacity>
            <Text style={styles.photoHint}>Toque para alterar foto</Text>
          </View>

          {/* Name */}
          <Text style={styles.label}>Seu nome</Text>
          <View style={styles.inputWrap}>
            <Feather name="user" size={16} color={theme.textSecondary} />
            <TextInput
              value={profile.name}
              onChangeText={(t) => setProfile({ ...profile, name: t })}
              placeholder="Ex: Maria Silva"
              placeholderTextColor={theme.textMuted}
              style={styles.input}
              maxLength={40}
              testID="input-name"
            />
          </View>

          {/* Phone */}
          <Text style={styles.label}>WhatsApp (opcional)</Text>
          <View style={styles.inputWrap}>
            <Feather name="phone" size={16} color={theme.textSecondary} />
            <TextInput
              value={profile.phone}
              onChangeText={(t) =>
                setProfile({ ...profile, phone: formatPhone(t) })
              }
              placeholder="(11) 99999-9999"
              placeholderTextColor={theme.textMuted}
              keyboardType="phone-pad"
              style={styles.input}
              testID="input-phone"
            />
          </View>
          <Text style={styles.hint}>
            Outras pessoas poderão te chamar no WhatsApp quando der match na carona.
          </Text>

          {/* Tip card */}
          <View style={styles.tipCard}>
            <View style={styles.tipIcon}>
              <Feather name="info" size={14} color={theme.passenger} />
            </View>
            <Text style={styles.tipText}>
              Seus dados ficam salvos só no seu celular. Você pode editar a
              qualquer momento.
            </Text>
          </View>

          {/* Save */}
          <TouchableOpacity
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            onPress={save}
            disabled={saving}
            testID="save-profile"
          >
            {saving ? (
              <ActivityIndicator color="#042F21" />
            ) : (
              <>
                <Feather name="check" size={16} color="#042F21" />
                <Text style={styles.saveText}>
                  {isFirstSetup ? "Começar a usar" : "Salvar"}
                </Text>
              </>
            )}
          </TouchableOpacity>

          {isFirstSetup && (
            <TouchableOpacity
              style={styles.skipBtn}
              onPress={() => router.replace("/")}
              testID="skip-profile"
            >
              <Text style={styles.skipText}>Pular por agora</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  scroll: { padding: 24, paddingBottom: 60 },
  header: {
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
  title: {
    color: theme.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  welcomeSub: {
    color: theme.textSecondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  photoWrap: { alignItems: "center", marginVertical: 20, gap: 8 },
  photoCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: theme.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.border,
    overflow: "hidden",
    position: "relative",
  },
  photo: { width: "100%", height: "100%" },
  photoBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.driver,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: theme.bg,
  },
  photoHint: { color: theme.textSecondary, fontSize: 12 },
  label: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 12,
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
  input: { flex: 1, color: theme.text, fontSize: 15, padding: 0 },
  hint: { color: theme.textMuted, fontSize: 12, marginTop: 6, lineHeight: 17 },
  tipCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: theme.passengerBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.passengerBorder,
    marginTop: 20,
  },
  tipIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.passengerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  tipText: { color: theme.text, fontSize: 12, flex: 1, lineHeight: 17 },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: theme.driver,
    paddingVertical: 15,
    borderRadius: 14,
    marginTop: 24,
  },
  saveText: { color: "#042F21", fontSize: 15, fontWeight: "800" },
  skipBtn: { alignItems: "center", marginTop: 12, padding: 10 },
  skipText: { color: theme.textSecondary, fontSize: 13, fontWeight: "600" },
});
