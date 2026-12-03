// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const { mutateAsync } = vi.hoisted(() => ({ mutateAsync: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('@/src/lib/hooks/useAuth', () => ({
  useLogin: () => ({ mutateAsync, isPending: false }),
}));
import LoginPage from '@/app/(admin)/login/page';

it('prevents native GET submission before the login UI is ready', () => {
  const markup = renderToString(<LoginPage />);
  expect(markup).toMatch(/<form\b[^>]*method="post"/);
  expect(markup.match(/<button\b[^>]*type="submit"[^>]*>/)?.[0]).toContain('disabled=""');
  expect(markup.match(/<input\b[^>]*id="password"[^>]*>/)?.[0]).toContain('disabled=""');
  expect(mutateAsync).not.toHaveBeenCalled();
});
