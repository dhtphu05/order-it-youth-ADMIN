import type React from "react"
import type { Metadata } from "next"
import localFont from "next/font/local"
import "./globals.css"
import Providers from './providers';

const beVietnam = localFont({
  src: [
    { path: "./fonts/be-vietnam-pro/regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/be-vietnam-pro/medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/be-vietnam-pro/semibold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/be-vietnam-pro/bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-be-vietnam-pro",
  display: "swap",
})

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
      <body className={`${beVietnam.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
