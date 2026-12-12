export type ImportResult = { task?: { id: string; href: string }; [key: string]: unknown };
/** Header metadata only. Gramps remains responsible for parsing genealogy records. */
export function declaredGedcomVersion(header: string): string | undefined {
  let inHeader = false;
  let inGedcom = false;
  for (const line of header.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)) {
    const match = /^\s*(\d+)\s+(\S+)(?:\s+(.*))?$/.exec(line);
    if (!match) continue;
    const level = Number(match[1]);
    const tag = match[2].toUpperCase();
    if (level === 0) {
      if (inHeader) break;
      inHeader = tag === 'HEAD';
      continue;
    }
    if (!inHeader) continue;
    if (level === 1) inGedcom = tag === 'GEDC';
    if (inGedcom && level === 2 && tag === 'VERS') return match[3]?.trim();
  }
  return undefined;
}
export type ExportResult = {
  task?: { id: string; href: string };
  file_name?: string;
  url?: string;
  [key: string]: unknown;
};

export type GedcomExportOptions = {
  privateRecords?: boolean;
  living?: 'IncludeAll' | 'FullNameOnly' | 'LastNameOnly' | 'ReplaceCompleteName' | 'ExcludeAll';
  includeMedia?: boolean;
  personHandle?: string;
};

export function safeExtension(extension: string) {
  const value = extension.trim().toLowerCase();
  if (!/^[a-z0-9]{1,24}$/.test(value)) throw new Error('Unsupported transfer format.');
  return value;
}

export function exportPath(extension: string, options: GedcomExportOptions = {}) {
  const params = new URLSearchParams();
  // Gramps's `private` flag excludes private records; the product option includes them.
  params.set('private', String(options.privateRecords !== true));
  if (options.living) params.set('living', options.living);
  if (options.includeMedia !== undefined) params.set('include_media', String(options.includeMedia));
  if (options.personHandle) params.set('handle', options.personHandle);
  const query = params.toString();
  return `/api/exporters/${safeExtension(extension)}/file${query ? `?${query}` : ''}`;
}
