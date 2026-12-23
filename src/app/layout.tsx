import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ENTNotes",
  description:
    "ENTNotes — Notas clínicas de Otorrinolaringología, escalas ORL, informes de NFL/FEES y análisis con Amazon Comprehend Medical.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ENTNotes",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="font-sans antialiased text-slate-900 bg-slate-50">
        {children}
      </body>
    </html>
  );
}
