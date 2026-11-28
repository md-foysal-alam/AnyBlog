// src/utils/mailer.ts
import "dotenv/config";
import { Resend } from "resend";

const resend  = new Resend(process.env.RESEND_API_KEY);
const appName = () => process.env.APP_NAME || "anyBlog";

// NOTE: onboarding@resend.dev only delivers to YOUR Resend account email.
// Verify a domain in Resend and set MAIL_FROM=you@yourdomain.com for real users.
const fromAddress = () => `${appName()} <${process.env.MAIL_FROM || "onboarding@resend.dev"}>`;

// FIX: escape user-controlled text before putting it in HTML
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

class Mailer {
  // FIX: Resend returns { data, error } and does NOT throw. Check it.
  private async send(to: string, subject: string, html: string) {
    const { error } = await resend.emails.send({ from: fromAddress(), to, subject, html });
    if (error) throw new Error(`Resend error: ${error.name} - ${error.message}`);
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