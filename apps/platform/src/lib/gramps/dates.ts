export const genealogyCalendars = [
  'Gregorian',
  'Julian',
  'Hebrew',
  'French Republican',
  'Persian',
  'Islamic',
  'Swedish',
] as const;
export const genealogyDateModifiers = [
  'Exact or partial date',
  'Before',
  'After',
  'About',
  'Between',
  'From–to',
  'Text only',
  'From',
  'To',
] as const;
export type GenealogyDate = {
  calendar?: number;
  modifier?: number;
  quality?: number;
  dateval?: Array<number | boolean>;
  text?: string;
  [key: string]: unknown;
};

/** A typed Gramps Date payload; Gramps computes calendar conversion and sortval. */
export function validateGenealogyDate(value: unknown): GenealogyDate {
  if (!value || typeof value !== 'object') throw new Error('Enter a valid genealogy date.');
  const date = value as GenealogyDate;
  if (
    !Number.isInteger(date.calendar) ||
    !Number.isInteger(date.modifier) ||
    !Number.isInteger(date.quality) ||
    !genealogyCalendars[date.calendar!] ||
    !genealogyDateModifiers[date.modifier!] ||
    ![0, 1, 2].includes(date.quality!)
  )
    throw new Error('Choose valid date, calendar and certainty options.');
  if (typeof date.text !== 'string' || date.text.length > 2000)
    throw new Error('Date text must be at most 2,000 characters.');
  if (date.modifier === 6 && !date.text.trim()) throw new Error('Enter the date as recorded.');
  const values = date.dateval;
  const range = date.modifier === 4 || date.modifier === 5;
  if (!Array.isArray(values) || values.length !== (range ? 8 : 4))
    throw new Error('Enter valid date components.');
  const maxMonth = date.calendar === 2 || date.calendar === 3 ? 13 : 12;
  for (let index = 0; index < values.length; index += 4) {
    const [day, month, year, dual] = values.slice(index, index + 4);
    if (
      typeof day !== 'number' ||
      typeof month !== 'number' ||
      typeof year !== 'number' ||
      typeof dual !== 'boolean' ||
      !Number.isInteger(day) ||
      day < 0 ||
      day > 31 ||
      !Number.isInteger(month) ||
      month < 0 ||
      month > maxMonth ||
      !Number.isInteger(year) ||
      Math.abs(year) > 9999
    )
      throw new Error('Check the day, month and year values. Blank components mean unknown.');
  }
  return {
    _class: 'Date',
    calendar: date.calendar,
    modifier: date.modifier,
    quality: date.quality,
    dateval: values,
    text: date.text.trim(),
    sortval: 0,
  };
}

export function dateFromForm(form: FormData, prefix = 'date'): GenealogyDate | undefined {
  if (form.get(`${prefix}-change`) !== 'on') return undefined;
  const mode = String(form.get(`${prefix}-modifier`) || '0');
  if (mode === 'clear')
    return validateGenealogyDate({
      calendar: 0,
      modifier: 0,
      quality: 0,
      dateval: [0, 0, 0, false],
      text: '',
    });
  const modifier = Number(mode);
  const values: Array<number | boolean> = [];
  for (let index = 0; index < (modifier === 4 || modifier === 5 ? 2 : 1); index++)
    values.push(
      Number(form.get(`${prefix}-day-${index}`) || 0),
      Number(form.get(`${prefix}-month-${index}`) || 0),
      Number(form.get(`${prefix}-year-${index}`) || 0),
      form.get(`${prefix}-dual-${index}`) === 'on',
    );
  return validateGenealogyDate({
    calendar: Number(form.get(`${prefix}-calendar`) || 0),
    modifier,
    quality: Number(form.get(`${prefix}-quality`) || 0),
    dateval: values,
    text: modifier === 6 ? String(form.get(`${prefix}-text`) || '') : '',
  });
}
export function dateLabel(date: GenealogyDate | undefined) {
  if (!date) return 'Not recorded';
  if (date.modifier === 6) return date.text || 'Not recorded';
  const parts = date.dateval || [];
  const point = (offset: number) => {
    const year = Number(parts[offset + 2]) || 0;
    const month = Number(parts[offset + 1]) || 0;
    const day = Number(parts[offset]) || 0;
    const yearText = year < 0 ? `${Math.abs(year)} BCE` : year ? String(year) : '';
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const values = !date.calendar
      ? [
          day ? (month ? String(day) : `day ${day}`) : '',
          month ? months[month - 1] || `month ${month}` : '',
          yearText,
        ]
      : [yearText, month ? `month ${month}` : '', day ? `day ${day}` : ''];
    return [...values, parts[offset + 3] ? '(dual year)' : ''].filter(Boolean).join(' ');
  };
  const start = point(0);
  if (!start) return date.text || 'Not recorded';
  const modifier = date.modifier || 0;
  return [
    date.quality === 1 ? 'Estimated' : date.quality === 2 ? 'Calculated' : '',
    modifier ? genealogyDateModifiers[modifier] : '',
    start,
    modifier === 4 || modifier === 5 ? `to ${point(4) || 'unknown'}` : '',
    date.calendar ? `(${genealogyCalendars[date.calendar] || 'recorded calendar'})` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
