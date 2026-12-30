import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockUpdate = vi.fn();
const mockAdd = vi.fn();

vi.mock('@/lib/firebase-admin', () => ({
  adminDb: {
    collection: vi.fn((name: string) => {
      if (name === 'transactions') {
        return {
          where: vi.fn(() => ({
            limit: vi.fn(() => ({
              get: mockGet,
            })),
          })),
          add: mockAdd,
        };
      }
      if (name === 'settings') {
        return {
          doc: vi.fn(() => ({
            get: vi.fn(async () => ({ data: () => ({ epaycoMerchantId: 'test_merchant' }) })),
          })),
        };
      }
      if (name === 'users') {
        return {
          doc: vi.fn(() => ({
            update: mockUpdate,
          })),
        };
      }
      if (name === 'courses') {
        return {
          doc: vi.fn(() => ({
            get: vi.fn(async () => ({ data: () => ({ price: 100000, title: 'Curso Pro', instructorId: 'inst_1' }) })),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ data: () => ({}) })) })),
        add: mockAdd,
      };
    }),
  },
}));

vi.mock('../email', () => ({
  sendEnrollmentWelcomeAction: vi.fn(async () => ({ success: true })),
}));

import { processEpaycoWebhook, verifyEpaycoTransaction } from '../epayco';

describe('ePayco payment actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects webhook payload without ref_payco', async () => {
    const res = await processEpaycoWebhook({});
    expect(res).toEqual({ success: false });
  });

  it('rejects spoofed webhook when ePayco pull validation fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      json: async () => ({ success: false }),
    })));

    const res = await processEpaycoWebhook({ x_ref_payco: 'ref_fake' });
    expect(res).toEqual({ success: false });
  });

  it('enforces idempotency if transaction was already processed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      json: async () => ({
        success: true,
        data: {
          x_ref_payco: 'ref_123',
          x_cod_response: 1,
          x_extra1: 'user_1',
          x_extra2: 'premium',
        },
      }),
    })));

    mockGet.mockResolvedValueOnce({ empty: false });

    const res = await processEpaycoWebhook({ x_ref_payco: 'ref_123' });
    expect(res).toEqual({ success: true, message: 'Ya procesada.' });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('blocks price manipulation when paid amount is lower than course price', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      json: async () => ({
        success: true,
        data: {
          x_ref_payco: 'ref_tampered',
          x_cod_response: 1,
          x_extra1: 'user_1',
          x_extra2: 'premium',
          x_extra3: 'course_1|none|none',
          x_amount: 1000,
        },
      }),
    })));

    mockGet.mockResolvedValueOnce({ empty: true });

    const res = (await processEpaycoWebhook({ x_ref_payco: 'ref_tampered' })) as { success: boolean; message?: string };
    expect(res.success).toBe(false);
    expect(res.message).toContain('menor al precio real');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('returns pending state for verifyEpaycoTransaction when x_cod_response is 3', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      json: async () => ({
        success: true,
        data: { x_cod_response: 3 },
      }),
    })));

    const res = await verifyEpaycoTransaction('ref_pending', 'user_1');
    expect(res).toEqual({ success: false, pending: true, message: 'Pago pendiente.' });
  });
});
