import w1 from "@/assets/models/woman_1.jpg.asset.json";
import w2 from "@/assets/models/woman_2.jpg.asset.json";
import w3 from "@/assets/models/woman_3.jpg.asset.json";
import m1 from "@/assets/models/man_1.jpg.asset.json";
import m2 from "@/assets/models/man_2.jpg.asset.json";
import m3 from "@/assets/models/man_3.jpg.asset.json";

export const MODELS = [
  { id: "woman_1", name: "Ira", group: "Women", url: w1.url },
  { id: "woman_2", name: "Nia", group: "Women", url: w2.url },
  { id: "woman_3", name: "Mei", group: "Women", url: w3.url },
  { id: "man_1", name: "Arjun", group: "Men", url: m1.url },
  { id: "man_2", name: "Lukas", group: "Men", url: m2.url },
  { id: "man_3", name: "Kofi", group: "Men", url: m3.url },
] as const;
