import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Multi-CRM Orchestrator",
  description: "Enterprise-grade multi-CRM orchestration platform",
};

const themeInitScript = `
(function(){try{var t=localStorage.getItem("multi_crm_theme");if(t==="dark"){var r=document.documentElement;r.setAttribute("data-theme","dark");r.classList.add("dark");r.style.colorScheme="dark";}}catch(e){}})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        suppressHydrationWarning
        className="antialiased min-h-[100dvh] bg-[var(--surface-canvas)] text-[var(--ink-primary)] relative overflow-x-hidden font-sans"
      >
        <ThemeProvider>
          {/* Route groups provide their own dashboard or auth shell. */}
          <div className="relative z-10 flex flex-col min-h-screen">
            {children}
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
