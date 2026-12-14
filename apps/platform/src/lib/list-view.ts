/** One row of the table view, holding only what the viewer may see. */
export type ListRow = {
  handle: string;
  name: string;
  gender: 'female' | 'male' | 'unknown';
  relation: string;
  steps?: string[];
  born: number;
  died: number | null;
  tithi: string;
  gotra: string;
  hometown: string;
  city: string;
  occupation: string;
};
