export const theme = {
  bg: "#09090B",
  surface: "#121214",
  surfaceElevated: "#1A1A1D",
  border: "#27272A",
  divider: "#1F2937",
  text: "#F8FAFC",
  textSecondary: "#94A3B8",
  textMuted: "#475569",
  driver: "#10B981",
  driverBg: "rgba(16, 185, 129, 0.08)",
  driverBorder: "rgba(16, 185, 129, 0.35)",
  passenger: "#3B82F6",
  passengerBg: "rgba(59, 130, 246, 0.08)",
  passengerBorder: "rgba(59, 130, 246, 0.35)",
  error: "#EF4444",
};

export const API_URL = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;
export const WS_URL = `${(process.env.EXPO_PUBLIC_BACKEND_URL || "").replace(
  /^http/,
  "ws"
)}/api/ws`;
