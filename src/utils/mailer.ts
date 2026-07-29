import nodemailer from 'nodemailer';
import config from '../config/environment';
import logger from './logger';

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.secure,
  auth: {
    user: config.smtp.user,
    pass: config.smtp.pass,
  },
});

export interface MailOptions {
  to: string;
  subject: string;
  text: string;
}

export async function sendMail(options: MailOptions): Promise<void> {
  const info = await transporter.sendMail({
    from: config.smtp.from,
    to: options.to,
    subject: options.subject,
    text: options.text,
  });
  logger.info(`Email sent to ${options.to}: ${options.subject}`);

  // No-op for real SMTP providers — only returns a URL for test transports like Ethereal.
  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    logger.info(`Preview: ${previewUrl}`);
  }
}
