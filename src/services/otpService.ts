import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import httpStatus from 'http-status';
import { prisma } from '../config/database';
import { OtpPurpose } from '../generated/prisma/client';
import ApiError from '../utils/ApiError';
import { sendMail } from '../utils/mailer';
import config from '../config/environment';

const OTP_LENGTH = 6;
const SALT_ROUNDS = 10;

function generateCode(): string {
  const max = 10 ** OTP_LENGTH;
  return crypto.randomInt(0, max).toString().padStart(OTP_LENGTH, '0');
}

function buildEmail(purpose: OtpPurpose, code: string): { subject: string; text: string } {
  if (purpose === 'EMAIL_VERIFICATION') {
    return {
      subject: 'Verify your email',
      text: `Your email verification code is ${code}. It expires in ${config.otp.expiryMinutes} minutes.`,
    };
  }
  return {
    subject: 'Your login code',
    text: `Your login code is ${code}. It expires in ${config.otp.expiryMinutes} minutes.`,
  };
}

class OtpService {

  async createAndSend(email: string, purpose: OtpPurpose): Promise<void> {
    const code = generateCode();
    const codeHash = await bcrypt.hash(code, SALT_ROUNDS);
    const expiresAt = new Date(Date.now() + config.otp.expiryMinutes * 60 * 1000);

    await prisma.otp.create({
      data: { email, purpose, codeHash, expiresAt },
    });

    const { subject, text } = buildEmail(purpose, code);
    await sendMail({ to: email, subject, text });
  }

  async verify(email: string, purpose: OtpPurpose, code: string): Promise<void> {
    const otp = await prisma.otp.findFirst({
      where: { email, purpose, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp || otp.expiresAt < new Date()) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid or expired code. Request a new one.');
    }

    if (otp.attempts >= config.otp.maxAttempts) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Too many attempts. Request a new code.');
    }

    const isMatch = await bcrypt.compare(code, otp.codeHash);
    if (!isMatch) {
      await prisma.otp.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid code');
    }

    await prisma.otp.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
  }
}

export default new OtpService();
