import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageState } from "@/components/ui/page-state";
import { PublicHeader } from "@/components/ui/public-header";

export default function NotFound() {
  return <div className="flex min-h-dvh flex-col bg-background"><PublicHeader /><main className="flex flex-1 items-center px-4 py-10"><PageState title="Không tìm thấy trang" description="Kiểm tra lại đường dẫn hoặc quay về trang chủ để tiếp tục." icon={SearchX} actions={<Button asChild><Link href="/"><ArrowLeft aria-hidden="true" />Về trang chủ</Link></Button>} /></main></div>;
}
