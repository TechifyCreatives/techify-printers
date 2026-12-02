/**
 * Sends a copy of a website form (repair requests, orders, enquiries) to the sales inbox.
 * The email address lives on the server (api/notify.ts), never in the browser.
 * Returns true when the email was accepted.
 */
export async function sendFormEmail(form: string, fields: Record<string, string | number | null | undefined>) {
  try {
    const response = await fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ form, fields, page: typeof window !== "undefined" ? window.location.href : "" }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
