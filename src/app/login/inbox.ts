const inboxes = [
  { name: "Gmail", url: "https://mail.google.com/mail/", domains: ["gmail.com", "googlemail.com"] },
  { name: "Outlook", url: "https://outlook.live.com/mail/", domains: ["outlook.com", "outlook.com.br", "hotmail.com", "hotmail.com.br", "live.com", "msn.com"] },
  { name: "Yahoo Mail", url: "https://mail.yahoo.com/", domains: ["yahoo.com", "yahoo.com.br", "ymail.com"] },
  { name: "iCloud Mail", url: "https://www.icloud.com/mail/", domains: ["icloud.com", "me.com", "mac.com"] },
];

export function inboxFor(email: string) {
  const domain = email.split("@").at(-1)?.toLowerCase() ?? "";
  return inboxes.find(item => item.domains.includes(domain)) ?? null;
}

export const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(value.trim());
