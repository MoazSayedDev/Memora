import { InternalServerErrorException, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { EmailService } from '../../../src/modules/email/email.service';

jest.mock('@nestjs/config', () => ({
  ConfigService: class {},
}));

const mockSendMail = jest.fn();
const mockVerify = jest.fn();

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(() => ({
      sendMail: mockSendMail,
      verify: mockVerify,
    })),
  },
}));

describe('EmailService', () => {
  let service: EmailService;

  beforeEach(() => {
    mockSendMail.mockReset();
    mockVerify.mockReset();
    jest.mocked(nodemailer.createTransport).mockClear();
    const configService = {
      getOrThrow: jest.fn((key: string) => {
        const values: Record<string, string> = {
          MAIL_HOST: 'smtp.gmail.com',
          MAIL_PORT: '587',
          MAIL_USER: 'test@memora.test',
          MAIL_PASSWORD: 'test-password',
          MAIL_FROM: 'Memora <test@memora.test>',
          FRONTEND_URL: 'http://localhost:5173',
        };
        return values[key];
      }),
    } as unknown as ConfigService;
    service = new EmailService(configService);
  });

  it('verifies the SMTP connection', async () => {
    mockVerify.mockResolvedValue(true);
    await expect(service.verifyConnection()).resolves.toBe(true);
  });

  it('configures SMTP connection, greeting, and socket timeouts', () => {
    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 10_000,
      }),
    );
  });

  it('handles SMTP connection verification failures', async () => {
    mockVerify.mockRejectedValue(new Error('SMTP unavailable'));
    await expect(service.verifyConnection()).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });

  it('sends verification and password reset emails', async () => {
    mockSendMail.mockResolvedValue({ messageId: 'test-message' });
    await expect(
      service.sendEmailVerification(
        'user@memora.test',
        '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      ),
    ).resolves.toBeUndefined();
    await expect(
      service.sendPasswordReset(
        'user@memora.test',
        '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      ),
    ).resolves.toBeUndefined();
    expect(mockSendMail).toHaveBeenCalledTimes(2);
  });

  it('sends escaped capsule invitation and owner notification emails', async () => {
    mockSendMail.mockResolvedValue({ messageId: 'test-message' });

    await service.sendCapsuleInvitation(
      'invitee@memora.test',
      '<Capsule>',
      'https://memora.test/invitations/token',
    );
    await service.sendCapsuleMemberJoined(
      'owner@memora.test',
      '<Capsule>',
      '<Member>',
    );

    expect(mockSendMail).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        to: 'invitee@memora.test',
        html: expect.stringContaining('&lt;Capsule&gt;'),
      }),
    );
    expect(mockSendMail).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        to: 'owner@memora.test',
        html: expect.stringContaining('&lt;Member&gt;'),
      }),
    );
  });

  it('logs SMTP delivery failures without rejecting the caller', async () => {
    const error = new Error('SMTP unavailable');
    const loggerSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation();
    mockSendMail.mockRejectedValue(error);
    await expect(
      service.sendCapsuleOpened('user@memora.test', 'Memories'),
    ).resolves.toBeUndefined();
    expect(loggerSpy).toHaveBeenCalledWith(
      'Failed to send email to user@memora.test',
      error.stack,
    );
    loggerSpy.mockRestore();
  });
});
