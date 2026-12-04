import type React from "react"
import type { Metadata } from "next"
import "./globals.css"
import Providers from './providers';

export const metadata: Metadata = {
  title: "Order IT Youth · Quản lý đơn hàng",
  description: "Đặt hàng và quản lý hoạt động thiện nguyện Order IT Youth",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="vi">
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
