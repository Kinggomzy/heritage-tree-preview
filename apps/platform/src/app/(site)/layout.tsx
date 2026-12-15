import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { AmbientEffects } from '@/components/AmbientEffects';
import { PublicShell } from '@/components/PublicShell';
import { getSitePresentation } from '@/lib/cms/site';
import { Figtree, Marcellus } from 'next/font/google';
import '../globals.css';
import '../premium.css';
import '../heirloom.css';
import '../polish.css';
import '../marketing.css';

// Marcellus is drawn from Roman stone lettering, the hand of family memorials.
const display = Marcellus({
  subsets: ['latin', 'latin-ext'],
  weight: '400',
  variable: '--font-display',
});
const sans = Figtree({ subsets: ['latin', 'latin-ext'], variable: '--font-body' });

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSitePresentation();
  return {
    title: site.defaultTitle || site.name,
    description: site.defaultDescription || 'Collaborative family-history workspace',
    metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
    icons: { icon: site.favicon, apple: site.appIcon },
    openGraph: { siteName: site.name },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const presentation = await getSitePresentation();
  const palette = presentation.colors;
  const style = palette
    ? ({
        '--brand-accent': palette.accent,
      } as CSSProperties)
    : undefined;
  return (
    <html lang="en" className={`h-full antialiased ${display.variable} ${sans.variable}`}>
      {/* Grammarly adds data-gr-* attributes before React hydrates this element.
          Keep the exception on body; descendant hydration checks stay enabled. */}
      <body className="min-h-full flex flex-col" style={style} suppressHydrationWarning>
        <AmbientEffects />
        <PublicShell presentation={presentation}>{children}</PublicShell>
      </body>
    </html>
  );
}
