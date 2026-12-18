import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Reservasi Iftar Ramadhan 2027',
  description: 'Sistem manajemen reservasi meja, laporan harian/bulanan, dan forecast Ramadhan 2027',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="antialiased bg-slate-50 text-slate-800">
        {children}
      </body>
    </html>
  );
}
