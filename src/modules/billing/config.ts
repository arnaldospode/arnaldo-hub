export const paymentPath = "/assinatura";
export const planPrice = "R$ 19,90";
export const signupEnabled = process.env.BILLING_SIGNUP_ENABLED === "true";

export function legalUrls() {
  function link(value: string | undefined) {
    if (!value || !URL.canParse(value)) return null;
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  }
  return { terms: link(process.env.BILLING_TERMS_URL), privacy: link(process.env.BILLING_PRIVACY_URL) };
}

export function commercialSignup() {
  const { terms, privacy } = legalUrls();
  const version = process.env.BILLING_TERMS_VERSION?.trim();
  return signupEnabled && terms && privacy && version && version.length <= 100 && terms.length <= 1500 &&
    privacy.length <= 1500 ? { terms, privacy, version } : null;
}
