/**
 * Family-lineage fields, grouped and ordered. Choices are suggestions, never limits:
 * every field accepts a custom value, and people can add their own categories.
 * Traditions differ by region and family, so nothing here is treated as authoritative.
 */

export const SECTIONS = [
  { key: 'about', label: 'About', level: 'tree' },
  { key: 'faith', label: 'Faith and community', level: 'family' },
  { key: 'lineage', label: 'Lineage and ancestry', level: 'family' },
  { key: 'worship', label: 'Family worship and customs', level: 'family' },
  { key: 'roots', label: 'Roots and places', level: 'tree' },
  { key: 'life', label: 'Education and work', level: 'tree' },
  { key: 'remembrance', label: 'Favourites and remembrance', level: 'family' },
  { key: 'contact', label: 'Contact', level: 'me' },
  { key: 'custom', label: 'Your own categories', level: 'family' },
  { key: 'events', label: 'Life events', level: 'tree' },
  { key: 'family', label: 'Family members', level: 'tree' },
  { key: 'photos', label: 'Photos', level: 'tree' },
] as const;
export type SectionKey = (typeof SECTIONS)[number]['key'];

export type Field = {
  key: string;
  label: string;
  section: SectionKey;
  options?: string[];
  /** Choices that depend on the value of another field. */
  by?: { parent: string; choices: Record<string, string[]> };
  /** The field is offered only when another field has one of these values. */
  when?: { key: string; values: string[] };
  /** Recorded once per marriage, keyed by the partner; edited with the marriages. */
  perMarriage?: boolean;
};

const list = (text: string) => text.split('|');
const faith = (...values: string[]) => ({ key: 'religion', values });
const HINDU = faith('Hinduism');
const DHARMIC = faith('Hinduism', 'Jainism', 'Sikhism', 'Buddhism');

const DENOMINATIONS: Record<string, string[]> = {
  Hinduism: list(
    'Vaishnava|Shaiva|Shakta|Smarta|Ganapatya|Saura|Arya Samaj|Lingayat / Veerashaiva',
  ),
  Islam: list('Sunni|Shia|Ibadi|Ahmadiyya|Non-denominational'),
  Christianity: list(
    'Catholic|Eastern Orthodox|Oriental Orthodox|Anglican|Protestant|Pentecostal|Church of the East|Latter-day Saints|Non-denominational',
  ),
  Sikhism: list('Khalsa|Sahajdhari|Namdhari|Nirankari|Udasi'),
  Buddhism: list('Theravada|Mahayana|Vajrayana|Navayana'),
  Jainism: list('Digambara|Shvetambara'),
  Judaism: list(
    'Orthodox|Modern Orthodox|Haredi|Hasidic|Conservative / Masorti|Reform / Progressive|Reconstructionist|Secular',
  ),
  Zoroastrianism: list('Parsi (Shahenshahi)|Parsi (Kadmi)|Fasli|Irani'),
  'Bahá’í Faith': [],
  Shinto: list('Shrine Shinto|Sect Shinto|Folk Shinto'),
  Taoism: list('Zhengyi|Quanzhen'),
  'Chinese folk religion': [],
  'Indigenous or traditional religion': list(
    'Yoruba (Isese)|Akan|Zulu|Sarna|Donyi-Polo|Native American|Aboriginal Australian|Māori',
  ),
  'No religion': list('Atheist|Agnostic|Humanist|Spiritual'),
};

const SCHOOLS: Record<string, string[]> = {
  Sunni: list('Hanafi|Maliki|Shafi’i|Hanbali|Salafi|Deobandi|Barelvi|Ahl-e-Hadith'),
  Shia: list('Twelver (Ja’fari)|Ismaili – Nizari|Ismaili – Musta’li (Bohra)|Zaydi|Alawite'),
  Catholic: list(
    'Latin (Roman)|Syro-Malabar|Syro-Malankara|Maronite|Melkite|Ukrainian Greek|Chaldean|Armenian|Coptic Catholic',
  ),
  'Eastern Orthodox': list('Greek|Russian|Serbian|Romanian|Bulgarian|Georgian|Antiochian'),
  'Oriental Orthodox': list(
    'Coptic|Ethiopian|Eritrean|Armenian Apostolic|Syriac|Malankara (Indian)',
  ),
  Protestant: list(
    'Lutheran|Reformed / Presbyterian|Methodist|Baptist|Congregational|Mennonite / Anabaptist|Adventist|Brethren|Quaker|Salvation Army|Church of South India|Church of North India|Mar Thoma',
  ),
  Theravada: list(
    'Siyam Nikaya|Amarapura Nikaya|Ramanna Nikaya|Maha Nikaya|Dhammayuttika|Thudhamma|Shwegyin',
  ),
  Mahayana: list('Zen / Chan / Seon|Pure Land|Nichiren|Tiantai / Tendai|Huayan|Shingon'),
  Vajrayana: list('Nyingma|Kagyu|Sakya|Gelug|Jonang|Newar'),
  Digambara: list('Bisapanth|Digambara Terapanth|Taran Panth|Kanji Panth'),
  Shvetambara: list('Murtipujak (Deravasi)|Sthanakvasi|Terapanth'),
};

const COMMUNITIES: Record<string, string[]> = {
  Brahmin: ['Brahmin'],
  Kshatriya: list('Rajput|Khatri|Maratha|Nair|Bunt|Kodava|Raju'),
  Vaishya: list('Agarwal|Maheshwari|Oswal|Khandelwal|Arya Vysya|Gupta|Lohana|Bania'),
  Shudra: list('Yadav|Kurmi|Vokkaliga|Kamma|Kapu|Reddy|Nadar|Ezhava|Jat|Gujjar'),
};

const SUB_COMMUNITIES: Record<string, string[]> = {
  Brahmin: list(
    'Saraswat|Kanyakubja|Gaur|Utkala|Maithil|Andhra|Dravida|Karnataka|Deshastha|Konkanastha|Karhade|Gurjar|Saryupareen|Iyer|Iyengar|Namboodiri|Kashmiri Pandit|Rarhi|Varendra|Anavil|Mohyal|Tyagi|Havyaka|Nagar',
  ),
  Rajput: list('Suryavanshi|Chandravanshi|Agnivanshi|Nagvanshi'),
  Agarwal: list('Bisa|Dasa|Marwari'),
};

/** Common pravaras per gotra. Families recite different sets; all can be overridden. */
const PRAVARAS: Record<string, string[]> = {
  Kashyapa: ['Kashyapa, Avatsara, Naidhruva', 'Kashyapa, Asita, Daivala'],
  Bharadvaja: ['Angirasa, Barhaspatya, Bharadvaja'],
  Vasishtha: ['Vasishtha', 'Vasishtha, Maitravaruna, Kaundinya', 'Vasishtha, Shaktri, Parashara'],
  Vatsa: ['Bhargava, Chyavana, Apnavana, Aurva, Jamadagnya'],
  Gautama: ['Angirasa, Ayasya, Gautama'],
  Vishvamitra: ['Vishvamitra, Aghamarshana, Kaushika', 'Vishvamitra, Devarata, Audala'],
  Atri: ['Atreya, Archananasa, Shyavashva'],
  Agastya: ['Agastya, Dardhachyuta, Idhmavaha'],
  Jamadagni: ['Bhargava, Chyavana, Apnavana, Aurva, Jamadagnya'],
  Shandilya: ['Kashyapa, Avatsara, Shandilya', 'Shandilya, Asita, Daivala'],
  Garga: ['Angirasa, Barhaspatya, Bharadvaja, Sainya, Gargya', 'Angirasa, Sainya, Gargya'],
  Parashara: ['Vasishtha, Shaktri, Parashara'],
  Kaushika: ['Vishvamitra, Aghamarshana, Kaushika'],
};

const SHAKHAS: Record<string, string[]> = {
  Rigveda: list('Shakala|Bashkala|Kaushitaki (Shankhayana)'),
  'Shukla Yajurveda': list('Madhyandina|Kanva'),
  'Krishna Yajurveda': list('Taittiriya|Maitrayani|Kathaka'),
  Samaveda: list('Kauthuma|Ranayaniya|Jaiminiya'),
  Atharvaveda: list('Shaunaka|Paippalada'),
};

const SUTRAS: Record<string, string[]> = {
  Shakala: ['Ashvalayana'],
  Bashkala: ['Shankhayana'],
  'Kaushitaki (Shankhayana)': ['Shankhayana'],
  Madhyandina: ['Katyayana (Paraskara)'],
  Kanva: ['Katyayana (Paraskara)'],
  Taittiriya: list('Apastamba|Baudhayana|Hiranyakeshi (Satyashadha)|Bharadvaja|Vaikhanasa'),
  Maitrayani: ['Manava', 'Varaha'],
  Kathaka: ['Kathaka (Laugakshi)'],
  Kauthuma: list('Drahyayana|Latyayana|Gobhila'),
  Ranayaniya: ['Drahyayana', 'Khadira'],
  Jaiminiya: ['Jaimini'],
  Shaunaka: ['Kaushika', 'Vaitana'],
  Paippalada: ['Paippalada'],
};

const UPAVEDAS: Record<string, string[]> = {
  Rigveda: ['Ayurveda'],
  'Shukla Yajurveda': ['Dhanurveda'],
  'Krishna Yajurveda': ['Dhanurveda'],
  Samaveda: ['Gandharvaveda'],
  Atharvaveda: ['Sthapatyaveda', 'Arthashastra'],
};

const SAMPRADAYAS: Record<string, string[]> = {
  Vaishnava: list(
    'Sri (Ramanuja)|Brahma (Madhva)|Gaudiya|Rudra (Pushtimarg)|Nimbarka|Ramanandi|Swaminarayan',
  ),
  Shaiva: list('Shaiva Siddhanta|Kashmir Shaivism|Nath|Pashupata|Virashaiva'),
  Shakta: ['Srikula', 'Kalikula'],
  Smarta: list('Shringeri|Kanchi|Puri|Dwarka|Jyotirmath'),
};

type Extra = Partial<Pick<Field, 'options' | 'by' | 'when' | 'perMarriage'>>;
const field = (section: SectionKey, key: string, label: string, extra: Extra = {}): Field => ({
  key,
  label,
  section,
  ...extra,
});
const about = (key: string, label: string, extra?: Extra) => field('about', key, label, extra);
const belief = (key: string, label: string, extra?: Extra) => field('faith', key, label, extra);
const lineage = (key: string, label: string, extra?: Extra) => field('lineage', key, label, extra);
const worship = (key: string, label: string, extra?: Extra) => field('worship', key, label, extra);
const roots = (key: string, label: string, extra?: Extra) => field('roots', key, label, extra);
const life = (key: string, label: string) => field('life', key, label);
const contact = (key: string, label: string) => field('contact', key, label);

const LANGUAGES = list(
  'Hindi|Bengali|Marathi|Telugu|Tamil|Gujarati|Urdu|Kannada|Odia|Malayalam|Punjabi|Assamese|Maithili|Konkani|Sindhi|Nepali|English|Arabic|Hebrew|Yiddish|Persian|Spanish|Portuguese|French|German|Mandarin|Cantonese|Japanese|Korean|Swahili|Yoruba',
);

const GOTRAS = [
  ...Object.keys(PRAVARAS),
  ...list('Sandhu|Sidhu|Gill|Dhillon|Grewal|Garg|Goyal|Bansal|Mittal|Singhal'),
];

// Order matters: a field that depends on another is listed after it.
export const FIELDS: Field[] = [
  about('nickname', 'Nickname or pet name'),
  about('religiousName', 'Religious or spiritual name'),
  about('motherTongue', 'Mother tongue', { options: LANGUAGES }),
  about('fatherTongue', 'Father tongue', { options: LANGUAGES }),
  about('languages', 'Other languages'),
  about('nationality', 'Nationality'),
  about('bio', 'In their own words'),

  belief('religion', 'Religion', { options: Object.keys(DENOMINATIONS) }),
  belief('denomination', 'Tradition or branch', {
    by: { parent: 'religion', choices: DENOMINATIONS },
  }),
  belief('school', 'School or sub-branch', { by: { parent: 'denomination', choices: SCHOOLS } }),
  belief('varna', 'Varna', {
    when: HINDU,
    options: list('Brahmin|Kshatriya|Vaishya|Shudra'),
  }),
  belief('community', 'Caste, jati or community', {
    when: faith(
      'Hinduism',
      'Jainism',
      'Sikhism',
      'Buddhism',
      'Islam',
      'Christianity',
      'Judaism',
      'Zoroastrianism',
      'Indigenous or traditional religion',
    ),
    by: { parent: 'varna', choices: COMMUNITIES },
  }),
  belief('subCommunity', 'Sub-group or sub-caste', {
    when: DHARMIC,
    by: { parent: 'community', choices: SUB_COMMUNITIES },
  }),
  belief('jainCommunity', 'Jain community', {
    when: faith('Jainism'),
    options: list(
      'Oswal|Porwal|Agrawal|Khandelwal (Saraogi)|Shrimal|Parwar|Humad|Bagherwal|Jaiswal|Golapurva|Saitwal|Chaturtha|Panchama',
    ),
  }),
  belief('gaccha', 'Gaccha or gana', {
    when: faith('Jainism'),
    options: list(
      'Tapa Gaccha|Kharatara Gaccha|Achal Gaccha|Parshvachandra Gaccha|Mula Sangh|Kashtha Sangh',
    ),
  }),
  belief('muslimLineage', 'Lineage group', {
    when: faith('Islam'),
    options: list(
      'Sayyid|Sharif|Shaikh|Siddiqui|Farooqui|Usmani|Alvi|Qureshi|Ansari|Hashmi|Pathan / Pashtun|Mughal|Memon|Khoja|Mappila',
    ),
  }),
  belief('tariqa', 'Sufi order (tariqa)', {
    when: faith('Islam'),
    options: list(
      'Qadiriyya|Naqshbandiyya|Chishtiyya|Suhrawardiyya|Shadhiliyya|Tijaniyya|Mevleviyya|Rifaiyya',
    ),
  }),
  belief('jewishHeritage', 'Jewish heritage', {
    when: faith('Judaism'),
    options: list(
      'Ashkenazi|Sephardi|Mizrahi|Yemenite|Beta Israel|Bene Israel|Cochin|Baghdadi|Italki|Romaniote|Bukharan|Mountain Jews',
    ),
  }),
  belief('priestlyStatus', 'Kohen, Levi or Yisrael', {
    when: faith('Judaism'),
    options: list('Kohen|Levi|Yisrael'),
  }),
  belief('amrit', 'Amrit status', {
    when: faith('Sikhism'),
    options: list('Amritdhari|Keshdhari|Sahajdhari'),
  }),

  lineage('gotra', 'Gotra at birth (before marriage)', { when: DHARMIC, options: GOTRAS }),
  lineage('gotraMarried', 'Gotra after marriage (current)', { when: DHARMIC, options: GOTRAS }),
  lineage('marriageGotra', 'Gotra after this marriage', { perMarriage: true, options: GOTRAS }),
  lineage('marriageDate', 'Date of this marriage', { perMarriage: true }),
  lineage('pravara', 'Pravara', { when: HINDU, by: { parent: 'gotra', choices: PRAVARAS } }),
  lineage('mul', 'Mool, mul or kul', { when: DHARMIC }),
  lineage('mukh', 'Mukh / mukhya', { when: DHARMIC }),
  lineage('vansh', 'Vansh (dynasty line)', {
    when: DHARMIC,
    options: list('Suryavansh|Chandravansh|Agnivansh|Nagvansh|Yaduvansh'),
  }),
  lineage('familyTitle', 'Family title or house name'),
  lineage('clan', 'Clan or tribe'),
  lineage('misl', 'Misl', {
    when: faith('Sikhism'),
    options: list(
      'Ahluwalia|Bhangi|Kanhaiya|Nakai|Ramgarhia|Sukerchakia|Phulkian|Dallewalia|Faizullapuria|Karorasinghia|Nishanwalia|Shaheedan',
    ),
  }),
  lineage('biradari', 'Biradari', { when: faith('Islam', 'Christianity') }),
  lineage('nasab', 'Nasab (paternal chain)', { when: faith('Islam') }),
  lineage('totem', 'Totem, moiety or iwi', { when: faith('Indigenous or traditional religion') }),
  lineage('generationName', 'Generation name', {
    when: faith('Chinese folk religion', 'Taoism', 'Buddhism'),
  }),
  lineage('ancestralHall', 'Ancestral hall or surname association', {
    when: faith('Chinese folk religion', 'Taoism'),
  }),

  worship('veda', 'Veda', { when: HINDU, options: Object.keys(SHAKHAS) }),
  worship('upaveda', 'Upaveda', { when: HINDU, by: { parent: 'veda', choices: UPAVEDAS } }),
  worship('shakha', 'Shakha', { when: HINDU, by: { parent: 'veda', choices: SHAKHAS } }),
  worship('sutra', 'Sutra', { when: HINDU, by: { parent: 'shakha', choices: SUTRAS } }),
  worship('shikha', 'Shikha', { when: HINDU, options: ['Dakshina (right)', 'Vama (left)'] }),
  worship('pada', 'Pada', { when: HINDU, options: ['Dakshina (right)', 'Vama (left)'] }),
  worship('devata', 'Devata of the Veda or family', { when: HINDU }),
  worship('sampradaya', 'Sampradaya', {
    when: DHARMIC,
    by: { parent: 'denomination', choices: SAMPRADAYAS },
  }),
  worship('charan', 'Charan', { when: HINDU }),
  worship('guru', 'Guru, peeth or math', { when: DHARMIC }),
  worship('kuldevta', 'Kuldevta', { when: DHARMIC }),
  worship('kuldevi', 'Kuldevi', { when: DHARMIC }),
  worship('gramDevta', 'Gram devta or devi', { when: DHARMIC }),
  worship('ishtaDevta', 'Ishta devta', { when: HINDU }),
  worship('janmaNakshatra', 'Janma nakshatra', {
    when: faith('Hinduism', 'Jainism'),
    options: list(
      'Ashwini|Bharani|Krittika|Rohini|Mrigashira|Ardra|Punarvasu|Pushya|Ashlesha|Magha|Purva Phalguni|Uttara Phalguni|Hasta|Chitra|Swati|Vishakha|Anuradha|Jyeshtha|Mula|Purva Ashadha|Uttara Ashadha|Shravana|Dhanishta|Shatabhisha|Purva Bhadrapada|Uttara Bhadrapada|Revati',
    ),
  }),
  worship('rashi', 'Rashi', {
    when: faith('Hinduism', 'Jainism'),
    options: list(
      'Mesha|Vrishabha|Mithuna|Karka|Simha|Kanya|Tula|Vrishchika|Dhanu|Makara|Kumbha|Meena',
    ),
  }),
  worship('parish', 'Parish, church or congregation', { when: faith('Christianity') }),
  worship('diocese', 'Diocese or district', { when: faith('Christianity') }),
  worship('baptism', 'Baptism (date and place)', { when: faith('Christianity') }),
  worship('confirmation', 'Confirmation or chrismation', { when: faith('Christianity') }),
  worship('patronSaint', 'Patron saint or name day', { when: faith('Christianity') }),
  worship('mosque', 'Mosque, imambargah or jamat', { when: faith('Islam') }),
  worship('gurdwara', 'Gurdwara', { when: faith('Sikhism') }),
  worship('synagogue', 'Synagogue', { when: faith('Judaism') }),
  worship('hebrewName', 'Hebrew name (with parents’ names)', { when: faith('Judaism') }),
  worship('barMitzvah', 'Bar or bat mitzvah', { when: faith('Judaism') }),
  worship('yahrzeit', 'Yahrzeit (Hebrew date)', { when: faith('Judaism') }),
  worship('navjote', 'Navjote and agiary', { when: faith('Zoroastrianism') }),
  worship('temple', 'Temple, monastery or shrine', {
    when: faith(
      'Hinduism',
      'Jainism',
      'Buddhism',
      'Shinto',
      'Taoism',
      'Chinese folk religion',
      'Zoroastrianism',
      'Bahá’í Faith',
    ),
  }),
  worship('refuge', 'Refuge or dharma name', { when: faith('Buddhism') }),
  worship('pilgrimage', 'Pilgrimages (yatra, Hajj, aliyah)'),
  worship('customs', 'Family customs and observances'),

  roots('hometown', 'Hometown'),
  roots('nativeVillage', 'Ancestral or native village'),
  roots('district', 'District and state'),
  roots('country', 'Country of origin'),
  roots('currentCity', 'Current city'),
  roots('migration', 'Family migration story'),
  roots('tirthPurohit', 'Tirth purohit or family record keeper', { when: HINDU }),

  life('education', 'Education'),
  life('occupation', 'Occupation'),
  life('familyOccupation', 'Traditional family occupation'),
  life('employer', 'Workplace'),
  life('achievements', 'Honours and achievements'),
  life('interests', 'Interests'),

  field('remembrance', 'favouriteFood', 'Favourite foods'),
  field('remembrance', 'favouriteSweet', 'Favourite sweets'),
  field('remembrance', 'favouriteDrink', 'Favourite drinks'),
  field('remembrance', 'favouriteFruit', 'Favourite fruits'),
  field('remembrance', 'remembranceWishes', 'Wishes for remembrance'),

  contact('email', 'Email'),
  contact('phone', 'Phone'),
  contact('address', 'Address'),
  contact('website', 'Website'),
];

export const FIELD = new Map(FIELDS.map((item) => [item.key, item]));

export type Values = Record<string, string | undefined>;

export function isOffered(item: Field, values: Values): boolean {
  return !item.when || item.when.values.includes(values[item.when.key] ?? '');
}

/** Suggested choices for a field given what has already been chosen. */
export function choicesFor(item: Field, values: Values): string[] {
  if (item.by) return item.by.choices[values[item.by.parent] ?? ''] ?? [];
  return item.options ?? [];
}

/** Changing a choice clears dependent suggestions that no longer apply; typed values stay. */
export function applyChoice(values: Values, key: string, value: string): Values {
  const next: Values = { ...values, [key]: value };
  for (const item of FIELDS) {
    const current = next[item.key];
    if (!item.by || !current) continue;
    if (choicesFor(item, values).includes(current) && !choicesFor(item, next).includes(current))
      next[item.key] = '';
  }
  return next;
}
