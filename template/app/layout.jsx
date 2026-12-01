import './fonts.css';
import './theme.css';
import './globals.css';
import { site, storyboard } from '@/lib/data';

export const metadata = {
  title: site.pages?.[0]?.title || site.business?.name,
  description: site.business?.description || site.pages?.[0]?.description || undefined,
};

export const viewport = { themeColor: storyboard.theme?.colors?.background || '#ffffff' };

export default function RootLayout({ children }) {
  return (
    <html lang={site.pages?.[0]?.lang || 'en'}>
      <body>{children}</body>
    </html>
  );
}
