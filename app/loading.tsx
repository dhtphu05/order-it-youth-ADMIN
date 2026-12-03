import { PageState } from "@/components/ui/page-state";

export default function Loading() {
  return <main className="flex min-h-[70dvh] items-center bg-background px-4 py-10"><PageState loading title="Đang tải nội dung…" description="Không gian của bạn sẽ sẵn sàng trong giây lát." /></main>;
}
