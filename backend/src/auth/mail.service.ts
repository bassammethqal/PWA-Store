import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(this.config.get<string>('SMTP_PORT') || 587),
        secure: this.config.get<string>('SMTP_SECURE') === 'true',
        auth: { user, pass },
      });
    }
  }

  private getFrontendBaseUrl(): string {
    const configured = this.config.get<string>('FRONTEND_URL')?.trim();
    if (configured) return configured.replace(/\/+$/, '');

    const vercelProd = this.config.get<string>('VERCEL_PROJECT_PRODUCTION_URL')?.trim();
    if (vercelProd) return `https://${vercelProd}`;

    const vercelUrl = this.config.get<string>('VERCEL_URL')?.trim();
    if (vercelUrl) return `https://${vercelUrl}`;

    return 'http://localhost:5173';
  }

  async sendVerificationEmail(to: string, token: string): Promise<void> {
    const frontendUrl = this.getFrontendBaseUrl();
    const verifyUrl = `${frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const subject = 'تأكيد البريد الإلكتروني — PWA Store';
    const html = `
      <div dir="rtl" style="font-family: sans-serif; line-height: 1.7;">
        <h2>مرحباً بك في PWA Store</h2>
        <p>يرجى تأكيد بريدك الإلكتروني لتفعيل التقييمات والتعليقات والمفضلة:</p>
        <p><a href="${verifyUrl}" style="background:#2563eb;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;">تأكيد البريد الإلكتروني</a></p>
      </div>
    `;
    await this.dispatch(to, subject, html, verifyUrl);
  }

  async sendPasswordResetEmail(to: string, token: string): Promise<void> {
    const frontendUrl = this.getFrontendBaseUrl();
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const subject = 'استعادة كلمة المرور — PWA Store';
    const html = `
      <div dir="rtl" style="font-family: sans-serif; line-height: 1.7;">
        <h2>طلب استعادة كلمة المرور</h2>
        <p>اضغط على الرابط التالي لإعادة تعيين كلمة المرور (صالح لمدة 30 دقيقة):</p>
        <p><a href="${resetUrl}" style="background:#2563eb;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;">إعادة تعيين كلمة المرور</a></p>
      </div>
    `;
    await this.dispatch(to, subject, html, resetUrl);
  }

  private async dispatch(to: string, subject: string, html: string, devFallbackUrl: string): Promise<void> {
    if (!this.transporter) {
      if (this.config.get<string>('NODE_ENV') !== 'production') {
        this.logger.warn(`SMTP not configured. Dev email link for ${to}: ${devFallbackUrl}`);
      } else {
        this.logger.error(`SMTP not configured in production; email "${subject}" to ${to} skipped.`);
      }
      return;
    }

    try {
      await this.transporter.sendMail({
        from: this.config.get<string>('MAIL_FROM') || 'PWA Store <noreply@pwastore.local>',
        to,
        subject,
        html,
      });
    } catch (error) {
      this.logger.error(`Failed sending email to ${to}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
