import { cn } from "@/lib/utils";
import { CAMPAIGN_LOGO_SRC } from "@/src/lib/campaign-brand";

export function CampaignLogo({ className }: { className?: string }) {
  return (
    <img
      src={CAMPAIGN_LOGO_SRC}
      alt=""
      width={48}
      height={48}
      className={cn("size-12 shrink-0 rounded-xl object-cover", className)}
    />
  );
}
