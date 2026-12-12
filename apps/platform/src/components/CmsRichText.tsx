import { RichText } from '@payloadcms/richtext-lexical/react';
import type { ComponentProps } from 'react';

export function CmsRichText({ data }: { data: unknown }) {
  if (!data || typeof data !== 'object' || !('root' in data)) return null;
  return (
    <RichText
      data={data as ComponentProps<typeof RichText>['data']}
      className="archive-editorial-content"
    />
  );
}
