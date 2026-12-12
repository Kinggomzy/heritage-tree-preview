import Image from 'next/image';

export function CmsImage({ media }: { media: unknown }) {
  if (!media || typeof media !== 'object' || !('url' in media) || typeof media.url !== 'string')
    return null;
  const item = media as { url: string; alt?: string; width?: number; height?: number };
  return (
    <figure className="archive-hero-media">
      <Image
        src={item.url}
        alt={item.alt || 'Family history archive'}
        width={item.width || 1400}
        height={item.height || 1000}
        unoptimized
      />
    </figure>
  );
}
