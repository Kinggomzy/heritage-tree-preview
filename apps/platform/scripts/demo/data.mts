import { createHash } from 'node:crypto';
export const demoHandle = (key: string) =>
  createHash('sha256').update(`genealogy-demo-v1:${key}`).digest('hex').slice(0, 32);
export const regions = [
  ['Andhra Pradesh', 'Vijayawada'],
  ['Arunachal Pradesh', 'Itanagar'],
  ['Assam', 'Guwahati'],
  ['Bihar', 'Patna'],
  ['Chhattisgarh', 'Raipur'],
  ['Goa', 'Panaji'],
  ['Gujarat', 'Ahmedabad'],
  ['Haryana', 'Gurugram'],
  ['Himachal Pradesh', 'Shimla'],
  ['Jharkhand', 'Ranchi'],
  ['Karnataka', 'Bengaluru'],
  ['Kerala', 'Kochi'],
  ['Madhya Pradesh', 'Bhopal'],
  ['Maharashtra', 'Mumbai'],
  ['Manipur', 'Imphal'],
  ['Meghalaya', 'Shillong'],
  ['Mizoram', 'Aizawl'],
  ['Nagaland', 'Kohima'],
  ['Odisha', 'Bhubaneswar'],
  ['Punjab', 'Amritsar'],
  ['Rajasthan', 'Jaipur'],
  ['Sikkim', 'Gangtok'],
  ['Tamil Nadu', 'Chennai'],
  ['Telangana', 'Hyderabad'],
  ['Tripura', 'Agartala'],
  ['Uttar Pradesh', 'Lucknow'],
  ['Uttarakhand', 'Dehradun'],
  ['West Bengal', 'Kolkata'],
  ['Andaman and Nicobar Islands', 'Sri Vijaya Puram'],
  ['Chandigarh', 'Chandigarh'],
  ['Dadra and Nagar Haveli and Daman and Diu', 'Daman'],
  ['Delhi', 'New Delhi'],
  ['Jammu and Kashmir', 'Srinagar'],
  ['Ladakh', 'Leh'],
  ['Lakshadweep', 'Kavaratti'],
  ['Puducherry', 'Puducherry'],
] as const;
export function demoRecords(media: string[]) {
  const records: Array<Record<string, unknown>> = [];
  const h = demoHandle;
  const add = (kind: string, key: string, value: Record<string, unknown>) =>
    records.push({ _class: kind, handle: h(key), ...value });
  const date = (year: number, month = 0, day = 0, modifier = 0, calendar = 0) => ({
    dateval: [day, month, year, false],
    modifier,
    calendar,
    quality: 0,
    text: '',
  });
  add('Place', 'india', { name: { value: 'India' }, title: 'India', place_type: 'Country' });
  regions.forEach(([region, city], index) => {
    add('Place', `region-${index}`, {
      name: { value: region },
      title: `${region}, India`,
      place_type: index < 28 ? 'State' : 'Union Territory',
      placeref_list: [{ ref: h('india') }],
    });
    add('Place', `city-${index}`, {
      name: { value: city },
      title: `${city}, ${region}, India`,
      place_type: 'City',
      placeref_list: [{ ref: h(`region-${index}`) }],
      alt_names: index === 10 ? [{ value: 'Bangalore', lang: 'en' }] : [],
    });
  });
  for (const [index, [country, city, lat, long]] of [
    ['United Kingdom', 'London', '51.5074', '-0.1278'],
    ['United States', 'New York', '40.7128', '-74.0060'],
    ['Canada', 'Toronto', '43.6532', '-79.3832'],
    ['Australia', 'Melbourne', '-37.8136', '144.9631'],
    ['Singapore', 'Singapore', '1.3521', '103.8198'],
  ].entries()) {
    add('Place', `country-${index}`, {
      name: { value: country },
      title: country,
      place_type: 'Country',
    });
    add('Place', `abroad-${index}`, {
      name: { value: city },
      title: `${city}, ${country}`,
      place_type: 'City',
      lat,
      long,
      placeref_list: [{ ref: h(`country-${index}`) }],
    });
  }
  for (const [key, title] of [
    ['demo-west-district', '[DEMO] Fictional West District'],
    ['demo-east-district', '[DEMO] Fictional East District'],
  ])
    add('Place', key, {
      name: { value: title },
      title,
      place_type: 'District',
      placeref_list: [{ ref: h('india') }],
    });
  add('Place', 'demo-historical-place', {
    name: { value: '[DEMO] Riverbend', lang: 'en', date: date(1950, 1, 1, 7) },
    title: '[DEMO] Riverbend - fictional boundary-change example',
    place_type: 'Town',
    alt_names: [
      {
        value: '[DEMO] River Ford',
        lang: 'en',
        date: { ...date(1880, 1, 1, 4), dateval: [1, 1, 1880, false, 31, 12, 1949, false] },
      },
      { value: '[DEMO] नदीपुर', lang: 'hi', date: date(1950, 1, 1, 7) },
    ],
    placeref_list: [
      {
        ref: h('demo-west-district'),
        date: { ...date(1880, 1, 1, 4), dateval: [1, 1, 1880, false, 31, 12, 1949, false] },
      },
      { ref: h('demo-east-district'), date: date(1950, 1, 1, 7) },
    ],
  });
  [
    'Verified source',
    'Needs research',
    'Family interview',
    'Migration',
    'Private research',
    'Photograph identified',
  ].forEach((name, index) =>
    add('Tag', `tag-${index}`, {
      name,
      color: ['#1f1f6a6a5757', '#a7a75f5f4545', '#626278789595'][index % 3],
      priority: index,
    }),
  );
  for (let index = 0; index < 8; index++) {
    add('Source', `source-${index}`, {
      gramps_id: `DEMO-S${index + 1}`,
      title: [
        'Rao family register',
        'Sen household ledger',
        'Fictional municipal birth register',
        'Family oral-history collection',
        'Illustrated migration letters',
        'Demo census extracts',
        'Marriage archive',
        'Portrait collection',
      ][index],
      author: index % 2 ? 'Demo Family Archive' : 'Fictional Records Office',
      pubinfo: 'Original fictional demonstration material; no real personal records.',
      abbrev: `DEMO-${index + 1}`,
      media_list: media[24 + (index % 5)] ? [{ ref: media[24 + (index % 5)] }] : [],
    });
    add('Citation', `citation-${index}`, {
      gramps_id: `DEMO-C${index + 1}`,
      source_handle: h(`source-${index}`),
      page: `Volume ${index + 1}, page ${12 + index}, entry ${index + 2}`,
      confidence: index % 5,
      private: index === 7,
      date: date(2025, 10, index + 1),
    });
  }
  for (let index = 0; index < 12; index++)
    add('Note', `note-${index}`, {
      gramps_id: `DEMO-N${index + 1}`,
      type: 'Person Note',
      private: index === 11,
      text: {
        string:
          index === 0
            ? 'This is a shared fictional research note. It is attached to several people to demonstrate shared-note editing.\nAll names, dates and relationships are invented.'
            : index === 11
              ? 'Private fictional research note: visible only to writing roles with private-record access.'
              : `Fictional research note ${index + 1}. Compare the family interview with the source register before drawing conclusions.\nNext step: confirm the place and date.`,
        tags: [],
      },
      format: 0,
    });
  const firstNames = [
    'Asha',
    'Arjun',
    'Leela',
    'Vikram',
    'Nandini',
    'Dev',
    'Mira',
    'Harish',
    'Kamala',
    'Rohan',
    'Priya',
    'Anil',
    'Tara',
    'Sanjay',
    'Kavya',
    'Mohan',
    'Savitri',
    'Rahul',
    'Deepa',
    'Nikhil',
    'आशा',
    'Ishaan',
    'Ananya',
    'José',
    'Zoë',
    'Mei',
    'Fatima',
    'Amir',
  ];
  const surnames = ['Rao', 'Sen', 'Mehta', 'Iyer', 'Shah', 'Bose', 'Kapoor', 'Nair'];
  for (let index = 0; index < 70; index++) {
    const depth = Math.floor(Math.log2(index + 1));
    const year =
      index < 63
        ? 1995 - depth * 29
        : index === 63
          ? 1992
          : index < 66
            ? 2020 + index - 64
            : index < 68
              ? 1980
              : index === 68
                ? 2012
                : 1988;
    const birth = `birth-${index}`;
    add('Event', birth, {
      gramps_id: `DEMO-E${index + 1}`,
      type: 'Birth',
      description: `Fictional birth record ${index + 1}`,
      date:
        index === 69
          ? date(0)
          : date(
              year,
              index % 4 ? (index % 12) + 1 : 0,
              index % 4 ? (index % 25) + 1 : 0,
              index % 7 === 0 ? 3 : 0,
            ),
      place: h(`city-${index % regions.length}`),
      private: index === 68,
      citation_list: [h(`citation-${index % 7}`)],
    });
    const refs = [{ ref: h(birth), role: 'Primary' }];
    if (year < 1950) {
      add('Event', `death-${index}`, {
        type: 'Death',
        description: `Fictional death record ${index + 1}`,
        date: date(year + 73, 4, 12),
        place: h(`city-${(index + 5) % regions.length}`),
        citation_list: [h('citation-0')],
      });
      refs.push({ ref: h(`death-${index}`), role: 'Primary' });
    }
    const duplicate = index === 66 || index === 67;
    add('Person', `person-${index}`, {
      gramps_id: `DEMO-I${index + 1}`,
      primary_name: {
        first_name: duplicate
          ? 'Ravi'
          : index === 63
            ? 'Samir'
            : firstNames[index % firstNames.length],
        surname_list: [{ surname: duplicate ? 'Mehta' : surnames[index % surnames.length] }],
        type: 'Birth Name',
      },
      gender: index === 69 ? 2 : index % 2 ? 1 : 0,
      private: index === 68,
      alternate_names:
        index % 5 === 0
          ? [
              {
                first_name: `Family name ${index + 1}`,
                surname_list: [{ surname: surnames[(index + 1) % surnames.length] }],
                type: 'Also Known As',
                private: index === 0,
              },
            ]
          : [],
      event_ref_list: refs,
      birth_ref_index: 0,
      death_ref_index: refs.length > 1 ? 1 : -1,
      citation_list: [h(`citation-${index % 7}`)],
      note_list: [h(`note-${index % 11}`), ...(index === 0 ? [h('note-11')] : [])],
      tag_list: [h(`tag-${index % 6}`)],
      attribute_list: [
        {
          type: 'Occupation',
          value: ['Teacher', 'Artisan', 'Researcher', 'Merchant', 'Archivist'][index % 5],
          private: false,
        },
      ],
      address_list:
        index % 3
          ? [
              {
                street: `${index + 1} Fictional Archive Lane`,
                city: regions[index % regions.length][1],
                country: 'India',
                postal: '000000',
                private: index === 0,
              },
            ]
          : [],
      urls:
        index % 4
          ? [
              {
                path: 'https://example.com/family-history',
                desc: 'Fictional research reference',
                type: 'Web Home',
              },
            ]
          : [],
      media_list: media[index % 24] ? [{ ref: media[index % 24] }] : [],
    });
  }
  for (let index = 0; index < 31; index++)
    add('Family', `family-${index}`, {
      gramps_id: `DEMO-F${index + 1}`,
      father_handle: h(`person-${index * 2 + 1}`),
      mother_handle: h(`person-${index * 2 + 2}`),
      child_ref_list: [{ ref: h(`person-${index}`), frel: 'Birth', mrel: 'Birth' }],
      type: 'Married',
      citation_list: [h('citation-6')],
      note_list: [h('note-0')],
    });
  add('Family', 'family-modern', {
    gramps_id: 'DEMO-F32',
    father_handle: h('person-63'),
    mother_handle: h('person-0'),
    child_ref_list: [
      { ref: h('person-64'), frel: 'Birth', mrel: 'Birth' },
      { ref: h('person-65'), frel: 'Birth', mrel: 'Birth' },
      { ref: h('person-68'), frel: 'Adopted', mrel: 'Adopted' },
    ],
    type: 'Married',
    media_list: media[28] ? [{ ref: media[28] }] : [],
  });
  add('Family', 'family-single-parent', {
    gramps_id: 'DEMO-F33',
    mother_handle: h('person-69'),
    father_handle: '',
    child_ref_list: [{ ref: h('person-68'), frel: 'Unknown', mrel: 'Birth' }],
    type: 'Unmarried',
  });
  for (let index = 0; index < 12; index++)
    add('Event', `research-event-${index}`, {
      type: ['Immigration', 'Residence', 'Census', 'Marriage', 'Occupation', 'Graduation'][
        index % 6
      ],
      description: `Fictional ${['migration', 'residence', 'census', 'marriage', 'occupation', 'graduation'][index % 6]} evidence ${index + 1}`,
      place: h(`abroad-${index % 5}`),
      date:
        index === 10
          ? { ...date(1900), modifier: 4, dateval: [0, 0, 1900, false, 0, 0, 1905, false] }
          : index === 11
            ? { ...date(0), modifier: 6, text: 'Spring, year uncertain' }
            : date(1900 + index * 8, 6, 15, index % 4),
      citation_list: [h(`citation-${index % 8}`)],
    });
  // Primary records first; families are added after their people so Gramps can
  // maintain reverse links and derive birth/death reference indices itself.
  const order = ['Place', 'Tag', 'Source', 'Citation', 'Note', 'Event', 'Person', 'Family'];
  return records.sort(
    (left, right) => order.indexOf(String(left._class)) - order.indexOf(String(right._class)),
  );
}
