import type { Hex } from 'viem';

export const REFUND_EXAMPLE = '0xff7d62a0f9f309bc03e16e4fcea173fa600cab9a4b70e989bb4eea8f2eae027a' as const;
export const LIMIT = 12;

export function parseSelection(value: string | string[] | undefined): Hex[] | null {
  if (value === undefined) return [];
  if (typeof value !== 'string' || value.length > LIMIT * 67 - 1) return null;
  const ids = value.split(',');
  if (ids.length > LIMIT || ids.some((h) => !/^0x[0-9a-fA-F]{64}$/.test(h))) return null;
  return [...new Set(ids.map((h) => h.toLowerCase() as Hex))];
}

export const portfolioPath = (ids: readonly string[]) => '/portfolio?ids=' + ids.join(',');
