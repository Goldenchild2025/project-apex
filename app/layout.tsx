import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/AuthProvider';
import { RadioProvider } from '@/lib/RadioProvider';
import LiveAwardsBanner from './components/LiveAwardsBanner';
import FloatingRadioPlayer from './components/FloatingRadioPlayer';

export const metadata: Metadata = {
  title: 'Project-Apex | AI Virtual Artist Ecosystem & Battle Arena',
  description:
    'Explore AI music, cinematic video drops, and live head-to-head battle arenas on Project-Apex.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-100 antialiased font-sans">
        <AuthProvider>
          <RadioProvider>
            <LiveAwardsBanner />
            {children}
            <FloatingRadioPlayer />
          </RadioProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
