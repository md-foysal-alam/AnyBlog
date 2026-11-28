import "dotenv/config";

const appName = () => process.env.APP_NAME || "anyBlog";
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

const escapeHtml = (s: string) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const maskEmail = (email: string) => {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 1)}***@${domain}`;
};

// accepts "me@gmail.com" or "anyBlog <me@gmail.com>" and returns just the address
const senderEmail = (raw: string) => (raw.match(/<(.+)>/)?.[1] ?? raw).replace(/"/g, "").trim();

class Mailer {
  private async send(to: string, subject: string, html: string) {
    const apiKey = process.env.BREVO_API_KEY;
    const sender = process.env.MAIL_SENDER_EMAIL;
    if (!apiKey || !sender) throw new Error("BREVO_API_KEY and MAIL_SENDER_EMAIL must be set.");

    const res = await fetch(BREVO_URL, {
      method  : "POST",
      headers : {
        "api-key"      : apiKey,
        "Content-Type" : "application/json",
        accept         : "application/json",
      },
      body: JSON.stringify({
        sender      : { name: appName(), email: senderEmail(sender) },
        to          : [{ email: to }],
        subject,
        htmlContent : html,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[mailer] Brevo error ${res.status}:`, body);
      throw new Error(`Brevo error ${res.status}`);
    }
  }

  public async sendSigninOtp(to: string, data: { name: string; otp: string; expiresAt: Date }) {
    await this.send(
      to,
      `${appName()} login code`,
      `<h1>Your login code</h1>
       <p>Hi ${escapeHtml(data.name)}, your code is: <strong style="font-size:24px">${escapeHtml(data.otp)}</strong></p>
       <p>It expires in 10 minutes. If this wasn't you, ignore this email.</p>`,
    );
  }

  public async sendPasswordReset(to: string, data: { name: string; otp: string; expiresAt: Date }) {
    await this.send(
      to,
      `${appName()} password reset code`,
      `<h1>Password Reset</h1>
       <p>Hi ${escapeHtml(data.name)}, your reset code is: <strong style="font-size:24px">${escapeHtml(data.otp)}</strong></p>
       <p>It expires in 10 minutes. If this wasn't you, ignore this email.</p>`,
    );
  }

  public async sendVerifyEmail(to: string, data: { name: string; token: string }) {
    const url = `${process.env.APP_URL}/verify-email?token=${encodeURIComponent(data.token)}`;
    await this.send(
      to,
      `Verify your ${appName()} email`,
      `<h1>Verify your email</h1>
       <p>Hi ${escapeHtml(data.name)}, click <a href="${escapeHtml(url)}">here to verify your email</a>.</p>`,
    );
  }
}

export default new Mailer();