"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageState } from "@/components/ui/page-state";
import { PublicHeader } from "@/components/ui/public-header";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="flex min-h-dvh flex-col bg-background"><PublicHeader /><main className="flex flex-1 items-center px-4 py-10"><PageState title="Chưa tải được trang" description="Bạn có thể thử tải lại nội dung hoặc quay về trang chủ." actions={<><Button onClick={reset}><RefreshCw aria-hidden="true" />Thử lại</Button><Button asChild variant="outline"><Link href="/">Về trang chủ</Link></Button></>} /></main></div>;
}
