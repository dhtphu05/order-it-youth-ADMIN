import { VolunteerSaleEntry } from "@/components/volunteer-sales/volunteer-sale-entry";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tạo đơn gây quỹ · Dệt Nắng Miền Quế",
  description: "Ghi đơn và gửi VietQR cho khách trong chiến dịch Xuân Tình Nguyện 2027.",
};

export default function Home() {
  return <VolunteerSaleEntry />;
}
