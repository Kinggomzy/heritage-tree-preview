import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('payload'))('sharp');
export async function makeDemoAssets(directory: string) {
  await mkdir(directory, { recursive: true });
  const files: Array<{ key: string; path: string; mime: string; description: string }> = [];
  const palette = ['#1f6a57', '#a75f45', '#627895', '#9c7844', '#78628b', '#446e79'];
  const skins = ['#b57b58', '#d99e79', '#8b573e', '#e9bc97', '#a26646', '#c08e6c'];
  for (let index = 0; index < 24; index++) {
    const colour = palette[index % palette.length];
    const skin = skins[index % skins.length];
    const hair = index < 8 ? '#c1b9a5' : index % 3 ? '#302a27' : '#69513e';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="800" viewBox="0 0 640 800"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#eee7d8"/><stop offset="1" stop-color="${colour}" stop-opacity=".45"/></linearGradient></defs><rect width="640" height="800" fill="url(#bg)"/><circle cx="470" cy="150" r="170" fill="#fff" opacity=".18"/><path d="M65 760Q80 555 255 535H385Q560 555 575 760" fill="${colour}"/><path d="M245 540L320 660L395 540" fill="#f6f0e4"/><path d="M282 463H358V558Q320 586 282 558Z" fill="${skin}"/><ellipse cx="320" cy="324" rx="125" ry="168" fill="${skin}"/><path d="M192 331Q155 110 321 112Q478 110 449 333L424 266Q380 269 335 206Q270 278 213 264Z" fill="${hair}"/><path d="M222 316Q246 298 268 315M373 315Q396 298 420 316" fill="none" stroke="${hair}" stroke-width="11" stroke-linecap="round"/><ellipse cx="249" cy="338" rx="8" ry="11" fill="#302a27"/><ellipse cx="394" cy="338" rx="8" ry="11" fill="#302a27"/><path d="M318 338L302 389Q319 402 337 389" fill="none" stroke="#895b46" stroke-width="6" stroke-linecap="round"/><path d="M277 432Q320 ${index % 2 ? 465 : 447} 363 432" fill="none" stroke="#7b493c" stroke-width="8" stroke-linecap="round"/>${index % 4 === 0 ? '<g fill="none" stroke="#544e43" stroke-width="8"><rect x="211" y="313" width="82" height="60" rx="20"/><rect x="348" y="313" width="82" height="60" rx="20"/><path d="M293 337H348"/></g>' : ''}<rect x="28" y="28" width="584" height="744" rx="8" fill="none" stroke="#fff" opacity=".55"/><text x="320" y="742" text-anchor="middle" font-family="sans-serif" font-size="16" letter-spacing="3" fill="#f8f3e8">FICTIONAL DEMO PORTRAIT ${index + 1}</text></svg>`;
    const path = join(directory, `portrait-${index + 1}.png`);
    await sharp(Buffer.from(svg)).png().toFile(path);
    files.push({
      key: `portrait-${index + 1}`,
      path,
      mime: 'image/png',
      description: `Original illustrated portrait of fictional demo family member ${index + 1}`,
    });
  }
  for (const [key, title, subtitle] of [
    ['register', 'FAMILY REGISTER', 'A fictional page from the Rao family archive'],
    ['letter', 'A LETTER HOME', 'Jaipur to London - a fictional migration story'],
    [
      'certificate',
      'MARRIAGE RECORD',
      'Fictional demonstration certificate - not an official record',
    ],
    ['map', 'PLACES WE CALLED HOME', 'Illustrated journeys across India and the wider world'],
    ['reunion', 'THE FAMILY ALBUM', 'Generations gathered - an illustrated demo archive'],
  ]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1000"><rect width="1400" height="1000" fill="#eae0ca"/><rect x="65" y="65" width="1270" height="870" rx="8" fill="#f8f2e5" stroke="#b49c75" stroke-width="3"/><text x="700" y="190" text-anchor="middle" font-family="Georgia,serif" font-size="58" fill="#234c3d">${title}</text><text x="700" y="252" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#725f48">${subtitle}</text>${Array.from({ length: 8 }, (_, index) => `<path d="M150 ${340 + index * 60}H1250" stroke="#d8cbb4" stroke-width="2"/><text x="170" y="${380 + index * 60}" font-family="Georgia,serif" font-size="26" fill="#74644f">${['Archive reference D-001', 'Names preserved with care', 'Dates recorded as found', 'Places connected across generations'][index % 4]}</text>`).join('')}<text x="700" y="890" text-anchor="middle" font-family="sans-serif" font-size="20" letter-spacing="4" fill="#a76c48">FICTIONAL DEMO MATERIAL</text></svg>`;
    const path = join(directory, `${key}.jpg`);
    await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toFile(path);
    files.push({
      key,
      path,
      mime: 'image/jpeg',
      description: `${title}: original fictional archive illustration`,
    });
  }
  const webp = join(directory, 'portrait-webp.webp');
  await sharp(files[12].path).webp({ quality: 85 }).toFile(webp);
  files.push({
    key: 'portrait-webp',
    path: webp,
    mime: 'image/webp',
    description: 'Fictional portrait in WebP format',
  });
  const stream =
    'BT /F1 22 Tf 60 750 Td (FICTIONAL DEMO ARCHIVE) Tj 0 -50 Td /F1 12 Tf (A sample source document for the genealogy demo.) Tj 0 -30 Td (Names, dates and events are invented.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const pdfPath = join(directory, 'archive-document.pdf');
  await writeFile(pdfPath, pdf);
  files.push({
    key: 'archive-document',
    path: pdfPath,
    mime: 'application/pdf',
    description: 'Fictional archive document for the PDF media state',
  });
  return files;
}
