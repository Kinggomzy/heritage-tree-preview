import type { ReactNode } from 'react';
import { RootLayout } from '@payloadcms/next/layouts';
import '@payloadcms/next/css';

import config from '../../../payload.config';
import { importMap } from './admin/importMap';
import { payloadServerFunction } from '@/payload/server-function';

export default function PayloadLayout({ children }: { children: ReactNode }) {
  return RootLayout({
    children,
    config,
    importMap,
    serverFunction: payloadServerFunction,
  });
}
