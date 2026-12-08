import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./theme-tokens.css";
import "./analytics-design-system.css";
import "./v6-8-ui.css";
import "./theme-light-surfaces.css";
import "./admin-chrome.css";
import "./admin-page-mockups.css";
import "./predictions-harmony.css";
import { LanguageProvider } from "@/components/language-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { readAppLocale } from "@/lib/app-locale-server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "WINIQ · Futbol Tahminleri",
  description: "WINIQ profesyonel futbol verileri, fikstür ve tahmin merkezi",
  applicationName: "WINIQ",
  appleWebApp: {
    capable: true,
    title: "WINIQ",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b192d" },
    { media: "(prefers-color-scheme: light)", color: "#f4f7fb" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await readAppLocale();
  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className={`${geistSans.className} min-h-full flex flex-col`}>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=location.pathname||'';var preview=p==='/admin/members/preview'||p.indexOf('/admin/members/preview/')===0;var admin=!preview&&(p==='/admin'||p.indexOf('/admin/')===0||['/predictions','/special','/coupons','/evaluation','/operations','/settings','/prediction-results','/match-result-performance','/teams','/top-scorers','/value-bets','/players','/fixtures'].some(function(r){return p===r||p.indexOf(r+'/')===0;}));if(admin){document.documentElement.dataset.theme='dark';document.documentElement.style.colorScheme='dark';return;}var k='bet-project-theme';var t=localStorage.getItem(k);if(t!=='dark'&&t!=='light'){var m=document.cookie.match(/(?:^|; )bet-project-theme=([^;]*)/);t=m?decodeURIComponent(m[1]):'light';}if(t!=='dark')t='light';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`,
          }}
        />
        <ThemeProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
