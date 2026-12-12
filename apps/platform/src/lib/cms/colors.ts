export const defaultBrandColors = { primary: '#1f6a57', secondary: '#182126', accent: '#d97706' };
export function hexColor(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value.trim())) return;
  const color = value.trim();
  return color.length === 4
    ? `#${color
        .slice(1)
        .split('')
        .map((v) => v + v)
        .join('')}`
    : color;
}
function rgb(value: string) {
  return [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16));
}
function luminance(value: string) {
  const parts = rgb(value).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
}
export function contrast(first: string, second: string) {
  const a = luminance(first),
    b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
function soft(value: string) {
  return `#${rgb(value)
    .map((channel) =>
      Math.round(channel * 0.14 + 255 * 0.86)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
export function validPrimaryColor(value: unknown) {
  const color = hexColor(value);
  return Boolean(
    color &&
    ['#ffffff', '#f6f7f4', soft(color)].every((background) => contrast(color, background) >= 4.5),
  );
}
export function validTextColor(value: unknown, primary: unknown) {
  const color = hexColor(value),
    brand = validPrimaryColor(primary) ? hexColor(primary)! : defaultBrandColors.primary;
  return Boolean(
    color &&
    ['#ffffff', '#f6f7f4', soft(brand)].every((background) => contrast(color, background) >= 4.5),
  );
}
export function brandColors(value?: { primary?: unknown; secondary?: unknown; accent?: unknown }) {
  const primary = hexColor(value?.primary),
    secondary = hexColor(value?.secondary);
  const palette = {
    primary: primary && validPrimaryColor(primary) ? primary : defaultBrandColors.primary,
    secondary:
      secondary && validTextColor(secondary, primary) ? secondary : defaultBrandColors.secondary,
    accent: hexColor(value?.accent) || defaultBrandColors.accent,
  };
  return { ...palette, soft: soft(palette.primary) };
}
