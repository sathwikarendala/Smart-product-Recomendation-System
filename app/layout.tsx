import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {title:"Prism | Smart Product Comparison",description:"Compare electronics by features and price."};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
