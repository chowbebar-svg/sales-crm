import { Controller, Get, Post, Body, Res, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { AppService } from './app.service';
import * as nodemailer from 'nodemailer';

type SmtpConfig = {
  host?: string;
  port?: string | number;
  user?: string;
  pass?: string;
};

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('api/health')
  health() {
    return {
      ok: true,
      service: 'apexflow-smtp',
      sendEmail: 'POST /api/send-email',
    };
  }

  private resolveSmtp(smtp?: SmtpConfig): SmtpConfig {
    return {
      host: (smtp?.host || process.env.SMTP_HOST || '').trim(),
      port: smtp?.port || process.env.SMTP_PORT || 587,
      user: (smtp?.user || process.env.SMTP_USER || '').trim(),
      pass: (smtp?.pass || process.env.SMTP_PASS || '').trim(),
    };
  }

  @Post('api/send-email')
  async sendEmail(
    @Body()
    body: {
      to?: string;
      subject?: string;
      body?: string;
      smtp?: SmtpConfig;
    },
    @Res() res: Response,
  ) {
    const { to, subject, body: text, smtp: smtpFromClient } = body || {};

    if (!to || !String(to).trim()) {
      return res
        .status(HttpStatus.BAD_REQUEST)
        .json({ success: false, error: 'Missing recipient email (to)' });
    }

    if (!subject || !String(subject).trim()) {
      return res
        .status(HttpStatus.BAD_REQUEST)
        .json({ success: false, error: 'Missing email subject' });
    }

    const smtp = this.resolveSmtp(smtpFromClient);

    if (!smtp.host || !smtp.user || !smtp.pass) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        error:
          'SMTP not configured. Open Settings & Mail, fill Host / User / App Password, then click Save Credentials.',
      });
    }

    try {
      const port = Number(smtp.port) || 587;
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port,
        secure: port === 465,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });

      await transporter.verify();

      const info = await transporter.sendMail({
        from: `"ApexFlow CRM" <${smtp.user}>`,
        to: String(to).trim(),
        subject: String(subject).trim(),
        text: text || '',
      });

      return res.status(HttpStatus.OK).json({
        success: true,
        messageId: info.messageId,
      });
    } catch (error: any) {
      const msg = error?.message || 'Send failed';
      // Common Gmail hint
      const hint = /Invalid login|Username and Password not accepted|EAUTH/i.test(msg)
        ? ' (For Gmail: use an App Password, not your normal password. Enable 2FA first.)'
        : '';
      return res
        .status(HttpStatus.INTERNAL_SERVER_ERROR)
        .json({ success: false, error: msg + hint });
    }
  }
}
