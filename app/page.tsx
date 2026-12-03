import { VolunteerSaleEntry } from "@/components/volunteer-sales/volunteer-sale-entry";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tạo đơn gây quỹ · Dệt Nắng Miền Quê",
  description: "Cùng Order IT Youth gây quỹ cho chiến dịch Xuân Tình Nguyện 2027.",
};

export default function Home() {
  return <VolunteerSaleEntry />;
}
