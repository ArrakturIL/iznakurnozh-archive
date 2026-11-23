/** Owner-controlled contact values. Do not use placeholders on production. */
export const siteConfig = {
  takedownEmail: "[EMAIL ДЛЯ ЗАПРОСОВ]",
  takedownDeadline: "[СРОК]",
} as const;

if (import.meta.env.PRODUCTION === "1") {
  if (Object.values(siteConfig).some((value) => value.startsWith("["))) {
    throw new Error("Production requires configured takedown contact details.");
  }
}
