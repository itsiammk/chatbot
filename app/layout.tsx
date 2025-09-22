import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ClientWrapper from "@/components/ClientWrapper";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ThemeProvider } from "@/components/theme-provider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "ChatBot SaaS - Add an AI assistant to your site in minutes",
  description: "Create intelligent chatbots for your website with our easy-to-use SaaS platform. Upload your FAQ content, get an embed script, and provide 24/7 AI-powered customer support.",
  keywords: "chatbot, AI assistant, customer support, website widget, SaaS, FAQ automation",
  authors: [{ name: "ChatBot SaaS" }],
  creator: "ChatBot SaaS",
  publisher: "ChatBot SaaS",
  robots: "index, follow",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://chatbot-saas.com",
    siteName: "ChatBot SaaS",
    title: "ChatBot SaaS - Add an AI assistant to your site in minutes",
    description: "Create intelligent chatbots for your website with our easy-to-use SaaS platform. Upload your FAQ content, get an embed script, and provide 24/7 AI-powered customer support.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "ChatBot SaaS - AI-powered customer support",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ChatBot SaaS - Add an AI assistant to your site in minutes",
    description: "Create intelligent chatbots for your website with our easy-to-use SaaS platform. Upload your FAQ content, get an embed script, and provide 24/7 AI-powered customer support.",
    images: ["/og-image.jpg"],
    creator: "@chatbotsaas",
  },
  viewport: "width=device-width, initial-scale=1",
  themeColor: "#3b82f6",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} font-sans antialiased min-h-screen bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ErrorBoundary>
            <ClientWrapper>
              {children}
            </ClientWrapper>
          </ErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  );
}
