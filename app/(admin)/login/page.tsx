'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PublicHeader } from '@/components/ui/public-header';
import { useLogin } from '@/src/lib/hooks/useAuth';
import { getRedirectPathForRole } from '@/src/lib/auth-storage';

const schema = z.object({
  email: z.string().trim().email('Nhập địa chỉ email hợp lệ.'),
  password: z.string().min(1, 'Nhập mật khẩu để tiếp tục.'),
});

type FormValues = z.infer<typeof schema>;

function getSignInError(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      return 'Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra và thử lại.';
    }
    if (error.response?.status === 429) {
      return 'Bạn đã thử đăng nhập nhiều lần. Vui lòng chờ một lúc rồi thử lại.';
    }
    if (!error.response) {
      return 'Chưa kết nối được máy chủ. Kiểm tra kết nối mạng và thử đăng nhập lại.';
    }
  }
  return 'Không thể đăng nhập lúc này. Vui lòng thử lại sau.';
}

export default function AdminLoginPage() {
  const router = useRouter();
  const login = useLogin();
  const [ready, setReady] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setReady(true); }, []);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: FormValues) => {
    if (!ready || login.isPending) return;
    setSubmitError(null);
    try {
      const result = await login.mutateAsync(values);
      router.replace(getRedirectPathForRole(result.user.role));
    } catch (error) {
      setSubmitError(getSignInError(error));
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="px-4 py-5 sm:px-8 sm:py-8">
        <div className="mx-auto grid w-full max-w-5xl items-stretch gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--sun)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/WebElement/BF.png" width={5000} height={3333} alt="Dệt Nắng Miền Quế – Xuân Tình Nguyện 2027" className="w-full object-contain max-md:max-h-52" />
          </div>
          <section aria-labelledby="login-title" className="surface min-w-0 px-5 py-6 sm:px-9 sm:py-8 md:flex md:flex-col md:justify-center">
            <h1 id="login-title" className="font-display text-3xl font-bold sm:text-[42px]">Đăng nhập</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Dành cho quản trị viên và nhân viên đội.</p>
            <form method="post" noValidate onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-5 sm:mt-8" aria-label="Đăng nhập nội bộ" aria-busy={!ready || login.isPending}>
              {submitError && (
                <div ref={errorRef} tabIndex={-1} role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800">
                  <CircleAlert className="mt-1 size-4 shrink-0" aria-hidden="true" /><span>{submitError}</span>
                </div>
              )}
              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-semibold text-slate-700">Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-muted-foreground" aria-hidden="true" />
                  <Input id="email" type="email" autoComplete="username" inputMode="email" placeholder="ten@donvi.com" spellCheck={false} className="pl-11" disabled={!ready || login.isPending}
                    aria-invalid={Boolean(form.formState.errors.email)} aria-describedby={form.formState.errors.email ? 'email-error' : undefined}
                    {...form.register('email', { onChange: () => setSubmitError(null) })} />
                </div>
                {form.formState.errors.email && <p id="email-error" className="text-sm text-red-700">{form.formState.errors.email.message}</p>}
              </div>
              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-semibold text-slate-700">Mật khẩu</label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-muted-foreground" aria-hidden="true" />
                  <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Nhập mật khẩu" className="pl-11 pr-12" disabled={!ready || login.isPending}
                    aria-invalid={Boolean(form.formState.errors.password)} aria-describedby={form.formState.errors.password ? 'password-error' : undefined}
                    {...form.register('password', { onChange: () => setSubmitError(null) })} />
                  <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 text-slate-500"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>
                    {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </Button>
                </div>
                {form.formState.errors.password && <p id="password-error" className="text-sm text-red-700">{form.formState.errors.password.message}</p>}
              </div>
              <Button type="submit" className="h-12 w-full" disabled={!ready || login.isPending}>
                {!ready || login.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                {!ready ? 'Đang chuẩn bị…' : login.isPending ? 'Đang đăng nhập…' : 'Đăng nhập'}
              </Button>
            </form>
            <Link href="/" className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">
              <ArrowLeft className="size-4" aria-hidden="true" /> Quay lại đặt hàng
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
