import type { Metadata } from 'next';
import { AuthProvider } from '@/context/AuthContext';
import './globals.css';

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://customsiq.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'CustomsIQ | Customs Clearance & HS Code Auto-Classifier',
  description:
    'Decision support tool for Indian importers, exporters, and CHA teams to extract commercial invoices and classify ITC-HS codes with human approval.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'CustomsIQ | HS Decision Support',
    description:
      'Upload a PDF invoice or batch SKU CSV, review AI-suggested HS code candidates with tariff rationale, and export PDF or JSON reports.',
    url: SITE_URL,
    siteName: 'CustomsIQ',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CustomsIQ | HS Decision Support',
    description:
      'Upload a PDF invoice or batch SKU CSV, review AI-suggested HS code candidates with tariff rationale, and export PDF or JSON reports.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-sand text-espresso antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
