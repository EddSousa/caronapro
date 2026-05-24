import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "caronapro_profile_v1";

export type Profile = {
  id: string;
  name: string;
  photo: string;
  phone: string;
};

const DEFAULT: Profile = {
  id: "user-" + Math.random().toString(36).slice(2, 10),
  name: "",
  photo: "",
  phone: "",
};

export async function getProfile(): Promise<Profile> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT, ...parsed };
  } catch {
    return { ...DEFAULT };
  }
}

export async function saveProfile(p: Profile): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(p));
}

export function isProfileComplete(p: Profile): boolean {
  return !!(p.name && p.name.trim().length >= 2);
}
