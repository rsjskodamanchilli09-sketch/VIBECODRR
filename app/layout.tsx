import type { Metadata } from 'next';
import { Nav, Footer, Intro } from '@/apps/web/components/Shell';
import './styles.css';
export const metadata: Metadata = {
  title: { default: 'VIBECODRR · JAS Studios', template: '%s · VIBECODRR' },
  description:
    'Check local web projects for broken references, code errors and missing page essentials.',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script src="/display.js" />
      </head>
      <body>
        <Intro />
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Nav />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
