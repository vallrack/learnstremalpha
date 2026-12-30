import { describe, it, expect } from 'vitest';
import { formatPrice, SUPPORTED_CURRENCIES } from '@/lib/currency';

describe('currency utilities', () => {
  it('includes COP and USD in supported currencies', () => {
    const codes = SUPPORTED_CURRENCIES.map((c) => c.code);
    expect(codes).toContain('COP');
    expect(codes).toContain('USD');
  });

  it('formats COP without decimals and USD with decimals', () => {
    const cop = formatPrice(50000, 'COP');
    const usd = formatPrice(19.99, 'USD');
    expect(cop).toContain('50.000');
    expect(usd).toContain('19.99');
  });

  it('falls back to COP when currency code is unknown', () => {
    const unknown = formatPrice(10000, 'XYZ');
    expect(unknown).toContain('10.000');
  });
});
