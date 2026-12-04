'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff, HeartHandshake, Loader2, LockKeyhole, UserRound } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PublicHeader } from '@/components/ui/public-header';
import { useLogin } from '@/src/lib/hooks/useAuth';
import { getRedirectPathForRole } from '@/src/lib/auth-storage';

const emailSchema = z.string().email();

const schema = z.object({
  identifier: z.string().trim().refine(
    (value) => /^[a-z][a-z0-9]{0,59}$/i.test(value) || emailSchema.safeParse(value).success,
    'Nhập tên đăng nhập hoặc email hợp lệ.',
  ),
  password: z.string().min(1, 'Nhập mật khẩu để tiếp tục.'),
});

type FormValues = z.infer<typeof schema>;

function getSignInError(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      return 'Tên đăng nhập, email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra và thử lại.';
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
    defaultValues: { identifier: '', password: '' },
  });

  const onSubmit = async (values: FormValues) => {
    if (!ready || login.isPending) return;
    setSubmitError(null);
    try {
      const result = await login.mutateAsync({
        email: values.identifier,
        password: values.password,
      });
      router.replace(getRedirectPathForRole(result.user.role));
    } catch (error) {
      setSubmitError(getSignInError(error));
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader actions={<span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-primary">Nội bộ</span>} />
      <main className="flex flex-1 items-center px-4 py-5 sm:px-8 sm:py-12">
        <div className="surface mx-auto grid w-full max-w-5xl overflow-hidden md:grid-cols-2">
          <section aria-labelledby="login-story-title" className="relative isolate hidden min-w-0 flex-col justify-center overflow-hidden bg-[linear-gradient(145deg,#fffaf5_0%,#fff2e5_100%)] px-7 py-9 sm:px-10 md:flex md:min-h-[560px] md:py-14 lg:px-12">
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 -left-36 -z-10 h-72 w-[140%] rotate-12 rounded-[50%] bg-[#ffe3c9]" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-56 -right-40 -z-10 h-72 w-[150%] -rotate-12 rounded-[50%] bg-[#ffedda]" />
            <HeartHandshake className="mb-6 size-16 text-primary sm:size-20 md:mb-9 md:size-28" strokeWidth={1.25} aria-hidden="true" />
            <h2 id="login-story-title" className="max-w-sm text-3xl font-semibold leading-[1.15] tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">Mỗi đơn hàng,<br />một điều tử tế.</h2>
            <p className="mt-5 max-w-xs text-sm leading-7 text-slate-600 md:text-base">Cùng đội chăm chút từng đơn hàng, để những điều tốt đẹp được nối dài.</p>
            <p className="mt-8 text-xs font-medium text-primary md:mt-14">Kết nối những điều tử tế</p>
          </section>
          <section aria-labelledby="login-title" className="min-w-0 bg-card px-5 py-6 sm:px-10 sm:py-8 md:flex md:flex-col md:justify-center md:py-12 lg:px-12">
            <span className="mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-primary"><LockKeyhole className="size-3.5" aria-hidden="true" />Dành cho đội vận hành</span>
            <h1 id="login-title" className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Chào mừng trở lại</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">Đăng nhập để quản lý đơn hàng và hoạt động của đội.</p>
            <form method="post" noValidate onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-5 sm:mt-8" aria-label="Đăng nhập nội bộ" aria-busy={!ready || login.isPending}>
              {submitError && (
                <div ref={errorRef} tabIndex={-1} role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800">
                  <CircleAlert className="mt-1 size-4 shrink-0" aria-hidden="true" /><span>{submitError}</span>
                </div>
              )}
              <div className="space-y-2">
                <label htmlFor="login-identifier" className="text-sm font-semibold text-slate-700">Tên đăng nhập hoặc email</label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-muted-foreground" aria-hidden="true" />
                  <Input id="login-identifier" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} className="pl-11" disabled={!ready || login.isPending}
                    aria-invalid={Boolean(form.formState.errors.identifier)} aria-describedby={form.formState.errors.identifier ? 'login-identifier-error' : undefined}
                    {...form.register('identifier', { onChange: () => setSubmitError(null) })} />
                </div>
                {form.formState.errors.identifier && <p id="login-identifier-error" className="text-sm text-red-700">{form.formState.errors.identifier.message}</p>}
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
            <p className="mt-5 border-t border-border/60 pt-5 text-center text-xs leading-5 text-slate-500">Dành cho quản trị viên và nhân viên đội.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
