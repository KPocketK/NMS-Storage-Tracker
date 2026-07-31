export const COLORS = {
  surface: "#0D1017",
  surface2: "#1A1D24",
  surface3: "#252932",
  onSurface: "#FFFFFF",
  onSurface2: "#A3A8B8",
  brand: "#FF8C00",
  cyan: "#00F3E7",
  border: "#2A2E39",
  error: "#FF4D4D",
};

export const API = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;

export type Item = { name: string; tags: string[] };
export type Container = { number: number; name: string; items: Item[] };
export type SearchHit = {
  item: string;
  tags: string[];
  container_number: number;
  container_name: string;
};
