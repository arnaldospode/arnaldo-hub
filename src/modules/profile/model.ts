import { z } from "zod";

export const states = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RO","RR","RS","SC","SP","SE","TO"] as const;
export const profilePath = "/perfil";
export const resizeTo = 384;
export const avatarMaxBytes = 300000;
export const avatarBucket = "hub-avatars";
export const avatarFile = (owner: string, avatar: string) => `${owner}/${avatar}.jpg`;
export const avatarUrl = (avatar: string) => `${profilePath}/foto?v=${encodeURIComponent(avatar)}`;
export const initials = (name: string) => name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]?.toLocaleUpperCase("pt-BR")).join("") || "?";

const field = (max: number) => z.string().trim().max(max);
export const profileFields = z.object({
  full_name: field(120).min(1),
  business_name: field(120),
  contact_email: z.string().trim().pipe(z.email().max(254).or(z.literal(""))),
  phone: field(40),
  city: field(100),
  state: z.enum(states).or(z.literal("")),
  instagram: field(31).transform(value => value.replace(/^@/, "")).pipe(z.string().regex(/^[a-zA-Z0-9_.]{0,30}$/)),
  website: field(300).pipe(z.url({ protocol: /^https?$/ }).refine(value => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return !url.username && !url.password;
  }).or(z.literal(""))),
  bio: field(600),
  revision: z.uuid().or(z.literal("")),
  photo: z.enum(["keep", "replace", "remove"]),
});

export type Profile = Omit<z.infer<typeof profileFields>, "photo"> & { avatar_id: string | null };
export const emptyProfile: Profile = {
  full_name: "", business_name: "", contact_email: "", phone: "", city: "", state: "", instagram: "",
  website: "", bio: "", revision: "", avatar_id: null,
};

export function greeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }).format(now));
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}
