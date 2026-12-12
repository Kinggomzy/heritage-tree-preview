export type SeoContent = {
  title: string;
  description: string;
  socialImage?: string | null;
  canonicalUrl?: string | null;
  noIndex?: boolean | null;
};

export function toMetadata(content?: SeoContent) {
  if (!content) return {};
  return {
    title: content.title,
    description: content.description,
    alternates: content.canonicalUrl ? { canonical: content.canonicalUrl } : undefined,
    robots: content.noIndex ? { index: false, follow: false } : undefined,
    openGraph: content.socialImage ? { images: [content.socialImage] } : undefined,
  };
}
