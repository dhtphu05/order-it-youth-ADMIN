// @vitest-environment node
import { expect, it, vi } from 'vitest';

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((path: string): never => { throw new Error(`NEXT_REDIRECT:${path}`); }),
}));
vi.mock('next/navigation', () => ({ redirect }));
import LegacyDeliveryPage from './page';

it('redirects the retired delivery URL into the staff workspace', () => {
  expect(() => LegacyDeliveryPage()).toThrow('NEXT_REDIRECT:/team/deliveries');
  expect(redirect).toHaveBeenCalledWith('/team/deliveries');
});
