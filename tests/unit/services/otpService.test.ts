import httpStatus from 'http-status';
import bcrypt from 'bcryptjs';
import otpService from '../../../src/services/otpService';
import { prisma } from '../../../src/config/database';
import { sendMail } from '../../../src/utils/mailer';

jest.mock('../../../src/config/database', () => ({
  prisma: {
    otp: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  },
}));
jest.mock('../../../src/utils/mailer');
jest.mock('bcryptjs');

const mockedPrisma = prisma as unknown as {
  otp: { create: jest.Mock; findFirst: jest.Mock; update: jest.Mock };
};
const mockedSendMail = sendMail as jest.Mock;
const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;

describe('OtpService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createAndSend()', () => {
    test('should store a hashed code and email it', async () => {
      (mockedBcrypt.hash as jest.Mock).mockResolvedValue('hashed-code');
      mockedPrisma.otp.create.mockResolvedValue({});
      mockedSendMail.mockResolvedValue(undefined);

      await otpService.createAndSend('alice@example.com', 'LOGIN');

      expect(mockedPrisma.otp.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'alice@example.com',
            purpose: 'LOGIN',
            codeHash: 'hashed-code',
          }),
        })
      );
      expect(mockedSendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'alice@example.com', subject: expect.any(String) })
      );
    });
  });

  describe('verify()', () => {
    const futureExpiry = new Date(Date.now() + 60_000);
    const pastExpiry = new Date(Date.now() - 60_000);

    test('should succeed and mark the OTP consumed on a matching code', async () => {
      mockedPrisma.otp.findFirst.mockResolvedValue({
        id: 1,
        codeHash: 'hashed-code',
        attempts: 0,
        expiresAt: futureExpiry,
      });
      (mockedBcrypt.compare as jest.Mock).mockResolvedValue(true);

      await otpService.verify('alice@example.com', 'LOGIN', '123456');

      expect(mockedPrisma.otp.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { consumedAt: expect.any(Date) },
      });
    });

    test('should throw 400 when no active OTP exists', async () => {
      mockedPrisma.otp.findFirst.mockResolvedValue(null);

      await expect(otpService.verify('alice@example.com', 'LOGIN', '123456')).rejects.toMatchObject({
        statusCode: httpStatus.BAD_REQUEST,
      });
    });

    test('should throw 400 when the OTP has expired', async () => {
      mockedPrisma.otp.findFirst.mockResolvedValue({
        id: 1,
        codeHash: 'hashed-code',
        attempts: 0,
        expiresAt: pastExpiry,
      });

      await expect(otpService.verify('alice@example.com', 'LOGIN', '123456')).rejects.toMatchObject({
        statusCode: httpStatus.BAD_REQUEST,
      });
    });

    test('should throw 400 once max attempts are exceeded', async () => {
      mockedPrisma.otp.findFirst.mockResolvedValue({
        id: 1,
        codeHash: 'hashed-code',
        attempts: 5,
        expiresAt: futureExpiry,
      });

      await expect(otpService.verify('alice@example.com', 'LOGIN', '123456')).rejects.toMatchObject({
        statusCode: httpStatus.BAD_REQUEST,
      });
    });

    test('should increment attempts and throw 401 on a wrong code', async () => {
      mockedPrisma.otp.findFirst.mockResolvedValue({
        id: 1,
        codeHash: 'hashed-code',
        attempts: 1,
        expiresAt: futureExpiry,
      });
      (mockedBcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(otpService.verify('alice@example.com', 'LOGIN', '000000')).rejects.toMatchObject({
        statusCode: httpStatus.UNAUTHORIZED,
      });
      expect(mockedPrisma.otp.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { attempts: { increment: 1 } },
      });
    });
  });
});
