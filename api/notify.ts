// Emails website form submissions (repair requests, new orders) to the sales inbox.
// It sends through the store's own Gmail / Google Workspace account over SMTP, so no
// customer data goes to any other service.
//
// Vercel environment variables:
//   SMTP_PASS     (required) Google app password for the sending account
//   SMTP_USER     (optional) sending account, default sales@techifystore.africa
//   NOTIFY_EMAIL  (optional) where to deliver, default sales@techifystore.africa
import tls from "node:tls";

const ALLOWED_FORMS = new Set(["Repair request", "New website order", "Contact enquiry", "Product request"]);
const SMTP_HOST = "smtp.gmail.com";
const SMTP_PORT = 465;

type Body = { form?: unknown; fields?: unknown; page?: unknown };

function clean(value: unknown, max = 2000) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, " ").trim().slice(0, max);
}

const b64 = (value: string) => Buffer.from(value, "utf8").toString("base64");
const wrap76 = (value: string) => value.replace(/(.{76})/g, "$1\r\n");

function buildMessage(from: string, to: string, subject: string, text: string) {
  return [
    `From: "Techify Store Africa" <${from}>`,
    `To: <${to}>`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(b64(text)),
  ].join("\r\n");
}

function smtpSend(user: string, pass: string, to: string, subject: string, text: string) {
  return new Promise<void>((resolve, reject) => {
    const steps: { send?: string; expect: number }[] = [
      { expect: 220 },
      { send: "EHLO techifystore.africa", expect: 250 },
      { send: "AUTH LOGIN", expect: 334 },
      { send: b64(user), expect: 334 },
      { send: b64(pass), expect: 235 },
      { send: `MAIL FROM:<${user}>`, expect: 250 },
      { send: `RCPT TO:<${to}>`, expect: 250 },
      { send: "DATA", expect: 354 },
      { send: `${buildMessage(user, to, subject, text)}\r\n.`, expect: 250 },
      { send: "QUIT", expect: 221 },
    ];
    let index = 0;
    let buffer = "";
    let done = false;
    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      socket.destroy();
      if (error) reject(error);
      else resolve();
    };

    const socket = tls.connect({ host: SMTP_HOST, port: SMTP_PORT, servername: SMTP_HOST });
    socket.setEncoding("utf8");
    socket.setTimeout(15000, () => finish(new Error("SMTP timeout")));
    socket.on("error", (error) => finish(error));
    socket.on("data", (chunk: string) => {
      buffer += chunk;
      if (!buffer.endsWith("\r\n")) return;
      const lines = buffer.split("\r\n").filter(Boolean);
      const last = lines[lines.length - 1] || "";
      if (!/^\d{3} /.test(last)) return; // multi-line reply not finished yet
      buffer = "";
      const code = Number(last.slice(0, 3));
      if (code !== steps[index].expect) {
        // After the message is accepted, a failed QUIT does not matter.
        if (index === steps.length - 1) return finish();
        return finish(new Error(`SMTP step ${index} failed with ${code}`));
      }
      index += 1;
      if (index >= steps.length) return finish();
      socket.write(`${steps[index].send}\r\n`);
    });
  });
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  let body: Body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON" });
    }
  }

  const form = clean(body?.form, 80);
  if (!ALLOWED_FORMS.has(form)) {
    return res.status(400).json({ error: "Unknown form" });
  }

  const rawFields = body?.fields && typeof body.fields === "object" ? (body.fields as Record<string, unknown>) : {};
  const fields: [string, string][] = Object.entries(rawFields)
    .slice(0, 25)
    .map(([key, value]) => [clean(key, 60), clean(value)] as [string, string])
    .filter(([key]) => Boolean(key));
  if (!fields.some(([, value]) => Boolean(value))) {
    return res.status(400).json({ error: "Empty form" });
  }

  const pass = process.env.SMTP_PASS;
  const user = process.env.SMTP_USER || "sales@techifystore.africa";
  const to = process.env.NOTIFY_EMAIL || "sales@techifystore.africa";
  if (!pass) {
    console.warn("notify: SMTP_PASS is not set, email skipped");
    return res.status(503).json({ error: "Email is not configured" });
  }

  const name = fields.find(([key]) => key === "Name" || key === "Customer")?.[1] || "Website visitor";
  const subject = `${form}: ${name} | Techify Store Africa`;
  const text = [
    `${form} from techifystore.africa`,
    "",
    ...fields.map(([key, value]) => `${key}: ${value || "-"}`),
    "",
    `Page: ${clean(body?.page, 300) || "-"}`,
    `Received: ${new Date().toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}`,
  ].join("\n");

  try {
    await smtpSend(user, pass, to, subject, text);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("notify: email failed", error instanceof Error ? error.message : error);
    return res.status(502).json({ error: "Email not sent" });
  }
}
