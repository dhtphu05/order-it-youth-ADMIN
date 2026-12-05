import { VolunteerSaleEntry } from "@/components/volunteer-sales/volunteer-sale-entry";
import { FUNDRAISER_NAME } from "@/src/lib/campaign-brand";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: `Tạo đơn · ${FUNDRAISER_NAME}`,
  description: "Ghi đơn và gửi VietQR cho khách trong chiến dịch Xuân Tình Nguyện 2027.",
};

export default function Home() {
  return <VolunteerSaleEntry />;
}
