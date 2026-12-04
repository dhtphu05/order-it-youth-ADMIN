import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicHeader } from "@/components/ui/public-header";

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-background">
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <section className="surface space-y-3 p-4 sm:p-6">
          <div aria-hidden="true" className="campaign-land h-32 rounded-lg sm:h-48" />
          <p className="page-eyebrow">404 · Order IT Youth</p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Không tìm thấy trang</h1>
          <p className="text-sm text-muted-foreground">Kiểm tra lại đường dẫn hoặc quay về trang chủ để tiếp tục.</p>
          <Button asChild><Link href="/"><ArrowLeft aria-hidden="true" />Về trang chủ</Link></Button>
        </section>
      </main>
    </div>
  );
}
