/** Serves the saved demo pictures where the application would call its media service. */
import type { ComponentProps } from 'react';

export const photoFile = (address: string) =>
  address.replace(/^.*\/media\/([^/]+)\/(thumbnail|file)$/, 'photos/$1.jpg');

export default function Image({
  src,
  fill,
  unoptimized,
  style,
  ...props
}: Omit<ComponentProps<'img'>, 'src'> & { src: string; fill?: boolean; unoptimized?: boolean }) {
  void unoptimized;
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img
      {...props}
      src={photoFile(src)}
      style={fill ? { ...style, position: 'absolute', width: '100%', height: '100%' } : style}
    />
  );
}
