import type { Metadata } from 'next';
import { AuthProvider } from '@/context/AuthContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'CustomsIQ | Customs Clearance & HS Code Auto-Classifier',
  description:
    'Decision support tool for Indian importers, exporters, and CHA teams to extract commercial invoices and classify ITC-HS codes with human approval.',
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
