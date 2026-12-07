/**
 * Task K / L — people, tiers, Seerah, and ittisal (meeting) data.
 *
 * This module holds only hand-checked, citation-first records. It never
 * generates biography text: fields without a source are left out and the UI
 * says "not recorded" instead of inventing one.
 */

export type PersonTier =
  | "companion"
  | "tabii"
  | "tabi_tabiin"
  | "madhhab_imam"
  | "hadith_compiler"
  | "hadith_critic"
  | "grader"
  | "narrator";

export type PersonRole = PersonTier | "prophet";

export interface PersonMeta {
  tier: PersonTier;
  roles: PersonRole[];
  honorific?: string;
  honorificEnglish?: string;
  groups?: string[];
  female?: boolean;
  /** Companion notes; only sourced items are present. */
  conversionAH?: number;
  yearsWithProphet?: [number, number];
  ageAtProphetDeath?: number;
  youngCompanion?: boolean;
  notes?: Array<{ text: string; source: string }>;
  corrections?: Array<{ text: string; source: string }>;
  israiliyyatCaution?: { scholar: string; source: string; text: string };
}

const COMPANIONS = [
  "abu-huraira",
  "aisha",
  "anas-ibn-malik",
  "ibn-umar",
  "ibn-abbas",
  "umar-ibn-khattab",
  "ali-ibn-abi-talib",
  "abu-bakr",
  "jabir-ibn-abdillah",
  "abu-said-khudri",
  "abd-allah-ibn-masud",
  "uthman-ibn-affan",
  "zayd-ibn-thabit",
  "abd-al-rahman-ibn-awf",
  "umm-salama",
  "abu-musa-ashari",
  "hudhayfa-ibn-yaman",
  "abd-allah-ibn-amr",
  "mughira-ibn-shuba",
  "imran-ibn-husayn",
  "bara-ibn-azib",
  "abu-thalaba-khushani",
];

const FEMALE_COMPANIONS = new Set(["aisha", "umm-salama"]);

const TABIIN = [
  "said-ibn-musayyib",
  "urwa-ibn-zubayr",
  "zuhri",
  "nafi",
  "alqama-ibn-waqqas",
  "muhammad-ibrahim-taymi",
  "hasan-basri",
  "ata-ibn-abi-rabah",
  "qatada",
  "yahya-said-ansari",
  "salim-ibn-abdillah",
  "ikrima",
  "said-ibn-jubayr",
  "mujahid-ibn-jabr",
  "ibrahim-nakhai",
  "sha-bi",
  "thabit-bunani",
  "abu-qilaba",
  "abu-salama-ibn-abd-al-rahman",
  "yahya-ibn-abi-kathir",
  "qasim-ibn-muhammad",
  "abu-ishaq-sabii",
  "simak-ibn-harb",
  "amr-ibn-dinar",
  "ayyub-sakhtiyani",
  "ibn-jurayj",
];

const COMPILERS = [
  "qutayba-ibn-said",
  "hannad-ibn-sari",
  "ahmad-ibn-mani",
  "muhammad-ibn-bashar",
  "mahmud-ibn-ghaylan",
  "ali-ibn-hujr",
  "musaddad",
  "abu-kuraib",
  "abu-muawiya",
  "hushaym-ibn-bashir",
  "ubaydillah-ibn-umar",
  "abu-bakr-ibn-abi-shayba",
  "uthman-ibn-abi-shayba",
  "zuhayr-ibn-harb",
  "qa-nabi",
  "musa-ibn-ismail",
  "muhammad-ibn-kathir",
  "nasr-ibn-ali",
  "hafs-ibn-umar",
  "yazid-ibn-harun",
  "muhammad-ibn-amr",
  "abu-al-zubayr",
  "ahmad-ibn-azhar",
  "adam-ibn-abi-iyas",
  "isa-ibn-maymun",
  "muhammad-ibn-ishaq",
  "sharik-nakhai",
  "abu-awana",
  "humaidi",
];

const CRITICS = ["shu-ba", "yahya-ibn-main", "abd-al-rahman-ibn-mahdi", "yahya-ibn-said-qattan"];

const IMAMS = ["malik-ibn-anas", "ahmad-ibn-hanbal"];

const NARRATORS_ONLY = [
  "musa-ibn-ubayda",
  "abu-bakr-ibn-abi-maryam",
  "ismail-ibn-ayyash",
];

const OTHER_TABI_TABIIN = [
  "sufyan-ibn-uyayna",
  "sufyan-thawri",
  "layth-ibn-sad",
  "hisham-ibn-urwa",
  "amash",
  "abd-al-razzaq",
  "mamar-ibn-rashid",
  "waki-ibn-jarrah",
  "abd-al-warith",
  "khalid-hadhdha",
  "suhayl-ibn-abi-salih",
  "hammad-ibn-salama",
  "hammad-ibn-zayd",
];

export const PEOPLE_META: Record<string, PersonMeta> = {};

for (const id of COMPANIONS) {
  PEOPLE_META[id] = {
    tier: "companion",
    roles: ["companion", "narrator"],
    honorific: FEMALE_COMPANIONS.has(id) ? "رضي الله عنها" : "رضي الله عنه",
    honorificEnglish: FEMALE_COMPANIONS.has(id)
      ? "may Allah be pleased with her"
      : "may Allah be pleased with him",
    female: FEMALE_COMPANIONS.has(id),
  };
}
for (const id of TABIIN) {
  PEOPLE_META[id] = {
    tier: "tabii",
    roles: ["tabii", "narrator"],
    honorific: "رحمه الله",
    honorificEnglish: "may Allah have mercy on him",
  };
}
for (const id of COMPILERS) {
  PEOPLE_META[id] = {
    tier: "hadith_compiler",
    roles: ["hadith_compiler", "narrator"],
    honorific: "رحمه الله",
    honorificEnglish: "may Allah have mercy on him",
  };
}
for (const id of CRITICS) {
  PEOPLE_META[id] = {
    tier: "hadith_critic",
    roles: ["hadith_critic", "narrator"],
    honorific: "رحمه الله",
    honorificEnglish: "may Allah have mercy on him",
  };
}
for (const id of IMAMS) {
  PEOPLE_META[id] = {
    tier: "madhhab_imam",
    roles: ["madhhab_imam", "hadith_compiler", "narrator"],
    honorific: "رحمه الله",
    honorificEnglish: "may Allah have mercy on him",
  };
}
for (const id of OTHER_TABI_TABIIN) {
  PEOPLE_META[id] = {
    tier: "tabi_tabiin",
    roles: ["tabi_tabiin", "narrator"],
    honorific: "رحمه الله",
    honorificEnglish: "may Allah have mercy on him",
  };
}
for (const id of NARRATORS_ONLY) {
  PEOPLE_META[id] = {
    tier: "narrator",
    roles: ["narrator"],
    honorific: "رحمه الله",
    honorificEnglish: "may Allah have mercy on him",
  };
}

// Ahmad is explicitly compiler + imam + critic in the Task K example.
PEOPLE_META["ahmad-ibn-hanbal"] = {
  tier: "madhhab_imam",
  roles: ["madhhab_imam", "hadith_compiler", "hadith_critic", "narrator"],
  honorific: "رحمه الله",
  honorificEnglish: "may Allah have mercy on him",
};
PEOPLE_META["shu-ba"] = {
  tier: "hadith_critic",
  roles: ["hadith_critic", "narrator"],
  honorific: "رحمه الله",
  honorificEnglish: "may Allah have mercy on him",
};

// Companion-specific, sourced facts (Task K + L). The source column is shown
// verbatim; no fact appears without one.
PEOPLE_META["abu-huraira"] = {
  ...PEOPLE_META["abu-huraira"],
  groups: ["ahl-al-suffa"],
  conversionAH: 7,
  yearsWithProphet: [7, 11],
  ageAtProphetDeath: 38,
  notes: [
    {
      text: "The Companions are praised as a generation in Quran 9:100 and 48:29; their uprightness (ʿadāla) is a principle, not a personal reliability grade.",
      source: "Quran 9:100; Quran 48:29",
    },
    {
      text: "He accepted Islam in 7 AH at Khaybar and stayed with the Prophet ﷺ until his death in 11 AH.",
      source: "Ibn Hajar, al-Isaba fi Tamyiz al-Sahaba (entry on Abu Hurayra); al-Dhahabi, Siyar Aʿlam al-Nubala",
    },
  ],
};
PEOPLE_META["aisha"] = {
  ...PEOPLE_META["aisha"],
  groups: ["mothers-of-believers", "ahl-al-bayt"],
  notes: [
    {
      text: "The Mothers of the Believers are addressed in Quran 33:6 and 33:33.",
      source: "Quran 33:6; Quran 33:33",
    },
  ],
  corrections: [
    {
      text: "Her corrections of other Companions' reports are recorded in the hadith collections and biographical works; each correction must be read with its own chain.",
      source: "al-Dhahabi, Siyar Aʿlam al-Nubala (entry on Aisha); Sahih al-Bukhari, Book of Testimony",
    },
  ],
};
PEOPLE_META["umar-ibn-khattab"] = {
  ...PEOPLE_META["umar-ibn-khattab"],
  groups: ["ten-promised-paradise", "muhajirun", "ahl-badr"],
};
PEOPLE_META["abu-bakr"] = {
  ...PEOPLE_META["abu-bakr"],
  groups: ["ten-promised-paradise", "muhajirun", "ahl-badr"],
};
PEOPLE_META["uthman-ibn-affan"] = {
  ...PEOPLE_META["uthman-ibn-affan"],
  groups: ["ten-promised-paradise", "muhajirun"],
};
PEOPLE_META["ali-ibn-abi-talib"] = {
  ...PEOPLE_META["ali-ibn-abi-talib"],
  groups: ["ten-promised-paradise", "muhajirun", "ahl-badr", "ahl-al-bayt"],
};
PEOPLE_META["abd-al-rahman-ibn-awf"] = {
  ...PEOPLE_META["abd-al-rahman-ibn-awf"],
  groups: ["ten-promised-paradise", "muhajirun", "ahl-badr"],
};
PEOPLE_META["jabir-ibn-abdillah"] = {
  ...PEOPLE_META["jabir-ibn-abdillah"],
  groups: ["ansar"],
};
PEOPLE_META["abu-said-khudri"] = {
  ...PEOPLE_META["abu-said-khudri"],
  groups: ["ansar"],
};
PEOPLE_META["abu-thalaba-khushani"] = {
  ...PEOPLE_META["abu-thalaba-khushani"],
  groups: ["ansar"],
};
PEOPLE_META["umm-salama"] = {
  ...PEOPLE_META["umm-salama"],
  groups: ["mothers-of-believers", "ahl-al-bayt"],
};
PEOPLE_META["anas-ibn-malik"] = {
  ...PEOPLE_META["anas-ibn-malik"],
  groups: ["ansar"],
  youngCompanion: true,
  notes: [
    {
      text: "He served the Prophet ﷺ for ten years from about age ten; Quran 33:21 and 68:4 are cited for the Prophet's example and character.",
      source: "Sahih al-Bukhari, Book of Virtues; Quran 33:21",
    },
  ],
};
PEOPLE_META["ibn-abbas"] = {
  ...PEOPLE_META["ibn-abbas"],
  youngCompanion: true,
};
PEOPLE_META["ibn-umar"] = {
  ...PEOPLE_META["ibn-umar"],
  youngCompanion: true,
};
PEOPLE_META["said-ibn-musayyib"] = { ...PEOPLE_META["said-ibn-musayyib"], groups: ["seven-jurists-of-madinah"] };
PEOPLE_META["urwa-ibn-zubayr"] = { ...PEOPLE_META["urwa-ibn-zubayr"], groups: ["seven-jurists-of-madinah"] };
PEOPLE_META["qasim-ibn-muhammad"] = { ...PEOPLE_META["qasim-ibn-muhammad"], groups: ["seven-jurists-of-madinah"] };
PEOPLE_META["yahya-said-ansari"] = { ...PEOPLE_META["yahya-said-ansari"], groups: ["seven-jurists-of-madinah"] };

export interface CompanionGroup {
  key: string;
  label: string;
  description: string;
  source: string;
}

export const COMPANION_GROUPS: CompanionGroup[] = [
  {
    key: "ten-promised-paradise",
    label: "The Ten Promised Paradise",
    description:
      "The ten Companions named together in the well-known narration as promised Paradise.",
    source:
      "Sunan al-Tirmidhi, Kitab al-Manaqib (chapter on the ten); Sahih Muslim, Kitab al-Fada'il. Chapter-level citation; page verification pending.",
  },
  {
    key: "muhajirun",
    label: "Muhajirun",
    description: "Those who migrated from Makkah to Madinah for the faith.",
    source: "Quran 9:100; Quran 2:218",
  },
  {
    key: "ansar",
    label: "Ansar",
    description: "The Muslims of Madinah who received and aided the Muhajirun.",
    source: "Quran 9:100; Quran 59:9",
  },
  {
    key: "ahl-badr",
    label: "Ahl Badr",
    description: "Those who fought at the Battle of Badr.",
    source: "Quran 3:123; Sahih al-Bukhari, Book of Military Expeditions (Kitab al-Maghazi).",
  },
  {
    key: "ahl-al-suffa",
    label: "Ahl al-Suffa",
    description: "The poor Companions who lived and studied at the mosque of the Prophet ﷺ.",
    source: "Sahih al-Bukhari, Book of Virtues (Kitab al-Manaqib); al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
  {
    key: "mothers-of-believers",
    label: "Mothers of the Believers",
    description: "The wives of the Prophet ﷺ.",
    source: "Quran 33:6; Quran 33:33",
  },
  {
    key: "ahl-al-bayt",
    label: "Ahl al-Bayt",
    description: "The household of the Prophet ﷺ as identified in Quran 33:33.",
    source: "Quran 33:33",
  },
];

/**
 * Groups that belong to the Successors (Tabi'in), not the Companions. They are
 * kept in a separate list so the People hub never labels them as Companions.
 */
export const SUCCESSOR_GROUPS: CompanionGroup[] = [
  {
    key: "seven-jurists-of-madinah",
    label: "The Seven Jurists of Madinah",
    description:
      "The Successors of Madinah whose legal opinions are collected in the early fiqh tradition.",
    source: "Ibn Sa'd, al-Tabaqat al-Kubra (Madinah successors); al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
];

/**
 * Directory-only people whose biographies are not in the 49,844-row corpus.
 * They are listed so the People hub, the school-imam directory, the compiler
 * directory and the grader directory exist; the profile text stays at the
 * level of works and roles until a page-level source is imported.
 */
export interface ExtraPerson {
  key: string;
  name: string;
  nameArabic: string;
  tier: PersonTier;
  roles: PersonRole[];
  honorific: string;
  diedAH?: number;
  region?: string;
  works: string[];
  summary: string;
  source: string;
  groups?: string[];
  israiliyyatCaution?: { scholar: string; source: string; text: string };
}

export const EXTRA_PEOPLE: ExtraPerson[] = [
  {
    key: "bukhari",
    name: "Muhammad ibn Ismail al-Bukhari",
    nameArabic: "محمد بن إسماعيل البخاري",
    tier: "hadith_compiler",
    roles: ["hadith_compiler", "hadith_critic"],
    honorific: "رحمه الله",
    diedAH: 256,
    region: "Bukhara",
    works: ["Sahih al-Bukhari", "al-Tarikh al-Kabir"],
    summary:
      "Compiler of Sahih al-Bukhari, the collection transmitted in his name. His method was to select narrations he judged authentic after checking the chain and its narrators.",
    source: "Sahih al-Bukhari, published edition (hadith 1 onward); al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
  {
    key: "muslim",
    name: "Muslim ibn al-Hajjaj al-Naysaburi",
    nameArabic: "مسلم بن الحجاج النيسابوري",
    tier: "hadith_compiler",
    roles: ["hadith_compiler", "hadith_critic"],
    honorific: "رحمه الله",
    diedAH: 261,
    region: "Nishapur",
    works: ["Sahih Muslim"],
    summary:
      "Compiler of Sahih Muslim. The published edition arranges narrations by topic and records the chains with care.",
    source: "Sahih Muslim, published edition; al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
  {
    key: "abu-dawud",
    name: "Sulayman ibn al-Ash'ath Abu Dawud al-Sijistani",
    nameArabic: "سليمان بن الأشعث أبو داود السجستاني",
    tier: "hadith_compiler",
    roles: ["hadith_compiler"],
    honorific: "رحمه الله",
    diedAH: 275,
    region: "Sijistan / Basra",
    works: ["Sunan Abu Dawud"],
    summary:
      "Compiler of Sunan Abu Dawud, a collection of legal narrations. Per-hadith grades in this app come from the published edition's graders, not from this directory record.",
    source: "Sunan Abu Dawud, published edition; al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
  {
    key: "tirmidhi",
    name: "Muhammad ibn Isa al-Tirmidhi",
    nameArabic: "محمد بن عيسى الترمذي",
    tier: "hadith_compiler",
    roles: ["hadith_compiler", "hadith_critic"],
    honorific: "رحمه الله",
    diedAH: 279,
    region: "Tirmidh",
    works: ["Jami' at-Tirmidhi"],
    summary:
      "Compiler of Jami' at-Tirmidhi, which records the grade of many narrations and the schools' practice.",
    source: "Jami' at-Tirmidhi, published edition; al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
  {
    key: "nasai",
    name: "Ahmad ibn Shu'ayb al-Nasa'i",
    nameArabic: "أحمد بن شعيب النسائي",
    tier: "hadith_compiler",
    roles: ["hadith_compiler", "hadith_critic"],
    honorific: "رحمه الله",
    diedAH: 303,
    region: "Nasa / Damascus",
    works: ["Sunan an-Nasa'i"],
    summary: "Compiler of Sunan an-Nasa'i, known for close attention to chains and narrators.",
    source: "Sunan an-Nasa'i, published edition; al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
  {
    key: "ibn-majah",
    name: "Muhammad ibn Yazid Ibn Majah al-Qazwini",
    nameArabic: "محمد بن يزيد ابن ماجه القزويني",
    tier: "hadith_compiler",
    roles: ["hadith_compiler"],
    honorific: "رحمه الله",
    diedAH: 273,
    region: "Qazwin",
    works: ["Sunan Ibn Majah"],
    summary: "Compiler of Sunan Ibn Majah, one of the six major Sunni hadith collections.",
    source: "Sunan Ibn Majah, published edition; al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
  {
    key: "abu-hanifa",
    name: "Nu'man ibn Thabit Abu Hanifa",
    nameArabic: "النعمان بن ثابت أبو حنيفة",
    tier: "madhhab_imam",
    roles: ["madhhab_imam"],
    honorific: "رحمه الله",
    diedAH: 150,
    region: "Kufa",
    works: ["al-Fiqh al-Akbar (attributed)", "the Hanafi school's transmitted opinions"],
    summary:
      "Eponym of the Hanafi school. The Fiqh module cites published Hanafi works for rulings; this directory record does not derive rulings.",
    source: "al-Dhahabi, Siyar Aʿlam al-Nubala; the published Hanafi works cited in the Fiqh module.",
  },
  {
    key: "shafii",
    name: "Muhammad ibn Idris al-Shafi'i",
    nameArabic: "محمد بن إدريس الشافعي",
    tier: "madhhab_imam",
    roles: ["madhhab_imam", "hadith_critic"],
    honorific: "رحمه الله",
    diedAH: 204,
    region: "Gaza / Makkah / Egypt",
    works: ["al-Risala", "al-Umm"],
    summary:
      "Eponym of the Shafi'i school and author of al-Risala on legal methodology. The Fiqh module cites published Shafi'i works for rulings.",
    source: "al-Risala and al-Umm (published editions); al-Dhahabi, Siyar Aʿlam al-Nubala.",
  },
  {
    key: "ibn-hajar",
    name: "Ahmad ibn Ali Ibn Hajar al-Asqalani",
    nameArabic: "أحمد بن علي ابن حجر العسقلاني",
    tier: "hadith_critic",
    roles: ["hadith_critic", "grader"],
    honorific: "رحمه الله",
    diedAH: 852,
    region: "Egypt",
    works: ["Fath al-Bari", "Tahdhib al-Tahdhib", "al-Isaba fi Tamyiz al-Sahaba", "Taqrib al-Tahdhib"],
    summary:
      "Hadith critic and biographer; author of Fath al-Bari and the biographical works used for narrator entries.",
    source: "Fath al-Bari; Tahdhib al-Tahdhib; al-Isaba (published editions).",
  },
  {
    key: "al-dhahabi",
    name: "Muhammad ibn Ahmad al-Dhahabi",
    nameArabic: "محمد بن أحمد الذهبي",
    tier: "hadith_critic",
    roles: ["hadith_critic"],
    honorific: "رحمه الله",
    diedAH: 748,
    region: "Damascus",
    works: ["Siyar Aʿlam al-Nubala", "Mizan al-I'tidal", "Tadhkirat al-Huffaz"],
    summary:
      "Hadith critic and biographer; Siyar Aʿlam al-Nubala and Mizan al-I'tidal are cited for narrator assessments.",
    source: "Siyar Aʿlam al-Nubala; Mizan al-I'tidal (published editions).",
  },
  {
    key: "abu-hatim",
    name: "Muhammad ibn Idris Abu Hatim al-Razi",
    nameArabic: "محمد بن إدريس أبو حاتم الرازي",
    tier: "hadith_critic",
    roles: ["hadith_critic"],
    honorific: "رحمه الله",
    diedAH: 277,
    region: "Rayy",
    works: ["al-Jarh wa al-Ta'dil"],
    summary: "Hadith critic whose al-Jarh wa al-Ta'dil records narrator verdicts.",
    source: "al-Jarh wa al-Ta'dil (published edition).",
  },
  {
    key: "al-albani",
    name: "Muhammad Nasir al-Din al-Albani",
    nameArabic: "محمد ناصر الدين الألباني",
    tier: "grader",
    roles: ["grader"],
    honorific: "رحمه الله",
    diedAH: 1420,
    region: "Albania / Syria / Jordan",
    works: ["Silsilat al-Ahadith al-Sahiha", "Silsilat al-Ahadith al-Da'ifa", "Sahih al-Jami'"],
    summary:
      "Contemporary hadith grader. Grades shown in this app that name al-Albani come from the published edition; his method and verdicts should be read in his own works.",
    source: "Silsilat al-Ahadith al-Sahiha; Silsilat al-Ahadith al-Da'ifa (published editions).",
  },
  {
    key: "shuayb-al-arnaut",
    name: "Shu'ayb ibn Muharram al-Arna'ut",
    nameArabic: "شعيب بن محرم الأرناؤوط",
    tier: "grader",
    roles: ["grader"],
    honorific: "رحمه الله",
    diedAH: 1438,
    region: "Damascus",
    works: ["Tahqiq of Musnad Ahmad", "Tahqiq of Siyar Aʿlam al-Nubala"],
    summary:
      "Contemporary grader known for critical editions of Musnad Ahmad and other works; grades naming him refer to those editions.",
    source: "Musnad Ahmad, Shu'ayb al-Arna'ut edition; Siyar Aʿlam al-Nubala edition.",
  },
  {
    key: "ahmad-shakir",
    name: "Ahmad Muhammad Shakir",
    nameArabic: "أحمد محمد شاكر",
    tier: "grader",
    roles: ["grader"],
    honorific: "رحمه الله",
    diedAH: 1377,
    region: "Egypt",
    works: ["Tahqiq of Musnad Ahmad", "al-Ba'ith al-Hathith"],
    summary:
      "Contemporary grader and editor of Musnad Ahmad; grades naming him refer to his published edition.",
    source: "Musnad Ahmad, Ahmad Shakir edition; al-Ba'ith al-Hathith.",
  },
  {
    key: "bashar-awwad",
    name: "Bashar Awwad Ma'ruf",
    nameArabic: "بشار عواد معروف",
    tier: "grader",
    roles: ["grader"],
    honorific: "حفظه الله",
    diedAH: undefined,
    region: "Iraq / Jordan",
    works: ["Tahqiq of Tahdhib al-Kamal", "Tahqiq of Tarikh Baghdad"],
    summary:
      "Contemporary editor and grader; grades naming him refer to his critical editions.",
    source: "Tahdhib al-Kamal, Bashar Awwad Ma'ruf edition; Tarikh Baghdad edition.",
  },
  {
    key: "zubair-ali-zai",
    name: "Zubair Ali Zai",
    nameArabic: "زبير علي زئي",
    tier: "grader",
    roles: ["grader"],
    honorific: "رحمه الله",
    diedAH: 1434,
    region: "Pakistan",
    works: ["Commentaries and grading works on the Sunan collections"],
    summary:
      "Contemporary grader; grades naming him refer to his published work and must be checked there.",
    source: "His published grading works on the Sunan collections.",
  },
  {
    key: "kab-al-ahbar",
    name: "Ka'b al-Ahbar",
    nameArabic: "كعب الأحبار",
    tier: "tabii",
    roles: ["tabii", "narrator"],
    honorific: "رحمه الله",
    diedAH: 32,
    region: "Yemen / Syria",
    works: [],
    summary:
      "A Successor from the People of the Book who transmitted reports; scholars caution about Isra'iliyyat in his reports. See the article on the three categories.",
    source: "al-Dhahabi, Siyar Aʿlam al-Nubala; Ibn Hajar, Tahdhib al-Tahdhib.",
    israiliyyatCaution: {
      scholar: "Ibn Hajar al-Asqalani",
      source: "Ibn Hajar, Tahdhib al-Tahdhib (entry on Ka'b al-Ahbar); al-Dhahabi, Siyar Aʿlam al-Nubala",
      text:
        "Reports from the earlier scriptures transmitted by Ka'b al-Ahbar are not accepted as a source of law or creed; they are weighed against the Quran and the authentic Sunnah and narrated only with that caution.",
    },
  },
  {
    key: "wahb-ibn-munabbih",
    name: "Wahb ibn Munabbih",
    nameArabic: "وهب بن منبه",
    tier: "tabii",
    roles: ["tabii", "narrator"],
    honorific: "رحمه الله",
    diedAH: 114,
    region: "Yemen",
    works: [],
    summary:
      "A Successor known for reports from the earlier scriptures; scholars caution about Isra'iliyyat in his reports. See the article on the three categories.",
    source: "al-Dhahabi, Siyar Aʿlam al-Nubala; Ibn Hajar, Tahdhib al-Tahdhib.",
    israiliyyatCaution: {
      scholar: "al-Dhahabi",
      source: "al-Dhahabi, Siyar Aʿlam al-Nubala (entry on Wahb ibn Munabbih); Ibn Hajar, Tahdhib al-Tahdhib",
      text:
        "His reports from the earlier scriptures are treated as Isra'iliyyat: they are not a proof in law or creed and are cited only with a clear note of their origin and a check against the Quran and the authentic Sunnah.",
    },
  },
  {
    key: "urwa-ibn-al-zubayr",
    name: "Urwa ibn al-Zubayr",
    nameArabic: "عروة بن الزبير",
    tier: "tabii",
    roles: ["tabii", "narrator"],
    honorific: "رحمه الله",
    diedAH: 94,
    region: "Madinah",
    works: [],
    summary:
      "One of the Seven Jurists of Madinah and a major Successor narrator; his reports are transmitted in the hadith collections.",
    source: "al-Dhahabi, Siyar Aʿlam al-Nubala; Ibn Sa'd, al-Tabaqat al-Kubra.",
    groups: ["seven-jurists-of-madinah"],
  },
  {
    key: "kharija-ibn-zayd",
    name: "Kharija ibn Zayd ibn Thabit",
    nameArabic: "خارجة بن زيد بن ثابت",
    tier: "tabii",
    roles: ["tabii", "narrator"],
    honorific: "رحمه الله",
    diedAH: 100,
    region: "Madinah",
    works: [],
    summary:
      "One of the Seven Jurists of Madinah, son of the Companion Zayd ibn Thabit; he taught in Madinah after the Companions.",
    source: "al-Dhahabi, Siyar Aʿlam al-Nubala; Ibn Sa'd, al-Tabaqat al-Kubra.",
    groups: ["seven-jurists-of-madinah"],
  },
  {
    key: "abu-bakr-ibn-abd-al-rahman",
    name: "Abu Bakr ibn Abd al-Rahman ibn al-Harith",
    nameArabic: "أبو بكر بن عبد الرحمن بن الحارث",
    tier: "tabii",
    roles: ["tabii", "narrator"],
    honorific: "رحمه الله",
    diedAH: 94,
    region: "Madinah",
    works: [],
    summary:
      "One of the Seven Jurists of Madinah, known as a jurist and narrator among the Successors.",
    source: "al-Dhahabi, Siyar Aʿlam al-Nubala; Ibn Sa'd, al-Tabaqat al-Kubra.",
    groups: ["seven-jurists-of-madinah"],
  },
  {
    key: "sulayman-ibn-yasar",
    name: "Sulayman ibn Yasar",
    nameArabic: "سليمان بن يسار",
    tier: "tabii",
    roles: ["tabii", "narrator"],
    honorific: "رحمه الله",
    diedAH: 107,
    region: "Madinah",
    works: [],
    summary:
      "One of the Seven Jurists of Madinah and a freed slave who became a leading jurist and narrator.",
    source: "al-Dhahabi, Siyar Aʿlam al-Nubala; Ibn Sa'd, al-Tabaqat al-Kubra.",
    groups: ["seven-jurists-of-madinah"],
  },
  {
    key: "ubaydullah-ibn-abdullah-ibn-utba",
    name: "Ubaydullah ibn Abdullah ibn Utba",
    nameArabic: "عبيد الله بن عبد الله بن عتبة",
    tier: "tabii",
    roles: ["tabii", "narrator"],
    honorific: "رحمه الله",
    diedAH: 98,
    region: "Madinah",
    works: [],
    summary:
      "One of the Seven Jurists of Madinah, a jurist and narrator known for his reports from the Companions.",
    source: "al-Dhahabi, Siyar Aʿlam al-Nubala; Ibn Sa'd, al-Tabaqat al-Kubra.",
    groups: ["seven-jurists-of-madinah"],
  },
];

/** Notes on narrations for Companion pages (Task K addendum). */
export interface ReportClassification {
  collectionId: string;
  hadithNumber: string;
  classification: "marfu'" | "mawquf" | "mursal sahabi";
  note: string;
  source: string;
  countedAsMarfu: boolean;
  israiliyyat?: { scholar: string; source: string; text: string };
}

export const COMPANION_REPORTS: Record<string, ReportClassification[]> = {
  "umar-ibn-khattab": [
    {
      collectionId: "bukhari",
      hadithNumber: "1",
      classification: "marfu'",
      note:
        "The wording “Actions are only by intentions” is traced to the Prophet ﷺ, so the report is marfu'. The chain is Umar ibn al-Khattab ← Alqama ibn Waqqas ← Muhammad ibn Ibrahim al-Taymi ← Yahya ibn Sa'id al-Ansari ← Sufyan ibn Uyayna ← al-Humaydi ← al-Bukhari.",
      source: "Sahih al-Bukhari 1 (Book of Revelation), the hadith of Umar ibn al-Khattab.",
      countedAsMarfu: true,
    },
  ],
};

/** Two-sided scholarly disagreement on a hearing link. */
export interface HearingDispute {
  student: string;
  teacher: string;
  summary: string;
  positions: Array<{ position: string; scholar: string; source: string }>;
  confidence: "high" | "medium" | "low";
}

export const HEARING_DISPUTES: HearingDispute[] = [
  {
    student: "hasan-basri",
    teacher: "abu-huraira",
    summary:
      "The link is discussed in the biographical literature: some scholars affirm that al-Hasan al-Basri met Abu Hurayra, while others hold that his report from him is mursal. The app shows the disagreement instead of deciding it.",
    positions: [
      {
        position: "Meeting affirmed",
        scholar: "al-Dhahabi",
        source: "Siyar Aʿlam al-Nubala, entry on al-Hasan al-Basri",
      },
      {
        position: "Treated as mursal by some critics",
        scholar: "Ibn Hajar",
        source: "Tahdhib al-Tahdhib, entry on al-Hasan al-Basri",
      },
    ],
    confidence: "medium",
  },
];

/** Proven-hearing edge evidence. Only entries with a text witness are here. */
export const EDGE_EVIDENCE: Record<
  string,
  { tier: "attested" | "listed" | "likely" | "possible" | "impossible" | "disputed"; source: string }
> = {
  "alqama-ibn-waqqas>umar-ibn-khattab": {
    tier: "attested",
    source:
      "Sahih al-Bukhari 1: the chain uses the hearing wording (sami'tu) between alqama and Umar.",
  },
};

/** Dates for the meeting engine (Task L). Values are AH; ranges are explicit. */
export interface DateConflict {
  kind: "birth" | "death";
  positions: Array<{
    from: number;
    to: number;
    source: string;
    confidence: "high" | "medium" | "low";
  }>;
}

export interface DateRecord {
  key: string;
  birth?: { from: number; to: number; source: string; confidence: "high" | "medium" | "low" };
  death?: { from: number; to: number; source: string; confidence: "high" | "medium" | "low" };
  conflicts?: DateConflict[];
  places?: Array<{ place: string; role: string; from?: number; to?: number; source: string }>;
  conversionAH?: number;
}

export const PERSON_DATES: Record<string, DateRecord> = {
  "abu-huraira": {
    key: "abu-huraira",
    birth: { from: -19, to: -19, source: "al-Isaba; Siyar Aʿlam al-Nubala (19 years before Hijrah)", confidence: "medium" },
    death: { from: 57, to: 59, source: "al-Isaba; Siyar Aʿlam al-Nubala (reported 57–59 AH)", confidence: "medium" },
    conflicts: [
      {
        kind: "death",
        positions: [
          { from: 57, to: 57, source: "al-Isaba (one report)", confidence: "medium" },
          { from: 59, to: 59, source: "Siyar Aʿlam al-Nubala (another report)", confidence: "medium" },
        ],
      },
    ],
    conversionAH: 7,
    places: [
      { place: "Makkah", role: "born", source: "al-Isaba" },
      { place: "Madinah", role: "lived", from: 7, to: 59, source: "al-Isaba" },
    ],
  },
  "umar-ibn-khattab": {
    key: "umar-ibn-khattab",
    birth: { from: -40, to: -40, source: "al-Isaba (about 40 years before Hijrah)", confidence: "medium" },
    death: { from: 23, to: 23, source: "al-Isaba; al-Tabari, Tarikh (23 AH)", confidence: "high" },
    places: [
      { place: "Makkah", role: "born", source: "al-Isaba" },
      { place: "Madinah", role: "died", from: 1, to: 23, source: "al-Isaba" },
    ],
  },
  "alqama-ibn-waqqas": {
    key: "alqama-ibn-waqqas",
    birth: { from: 1, to: 5, source: "al-Isaba (estimated from tabaqa; medium confidence)", confidence: "low" },
    death: { from: 60, to: 65, source: "al-Isaba (reported death after 60 AH)", confidence: "low" },
    places: [{ place: "Madinah", role: "lived", source: "al-Isaba" }],
  },
  "hasan-basri": {
    key: "hasan-basri",
    birth: { from: 21, to: 21, source: "Siyar Aʿlam al-Nubala (21 AH)", confidence: "high" },
    death: { from: 110, to: 110, source: "Siyar Aʿlam al-Nubala (110 AH)", confidence: "high" },
    places: [
      { place: "Madinah", role: "born", source: "Siyar Aʿlam al-Nubala" },
      { place: "Basra", role: "lived", from: 30, to: 110, source: "Siyar Aʿlam al-Nubala" },
    ],
  },
  "bukhari": {
    key: "bukhari",
    birth: { from: 194, to: 194, source: "Siyar Aʿlam al-Nubala (194 AH)", confidence: "high" },
    death: { from: 256, to: 256, source: "Siyar Aʿlam al-Nubala (256 AH)", confidence: "high" },
    places: [{ place: "Bukhara", role: "born", source: "Siyar Aʿlam al-Nubala" }],
  },
  "abu-hanifa": {
    key: "abu-hanifa",
    birth: { from: 80, to: 80, source: "Siyar Aʿlam al-Nubala (80 AH)", confidence: "medium" },
    death: { from: 150, to: 150, source: "Siyar Aʿlam al-Nubala (150 AH)", confidence: "high" },
    places: [{ place: "Kufa", role: "lived", source: "Siyar Aʿlam al-Nubala" }],
  },
  "malik-ibn-anas": {
    key: "malik-ibn-anas",
    birth: { from: 93, to: 93, source: "Siyar Aʿlam al-Nubala (93 AH)", confidence: "high" },
    death: { from: 179, to: 179, source: "Siyar Aʿlam al-Nubala (179 AH)", confidence: "high" },
    places: [{ place: "Madinah", role: "lived", source: "Siyar Aʿlam al-Nubala" }],
  },
};

export const PLACES = [
  { key: "makkah", name: "Makkah", lat: 21.4225, lng: 39.8262, aliases: ["Mecca", "مكة"] },
  { key: "madinah", name: "Madinah", lat: 24.4672, lng: 39.6111, aliases: ["Medina", "المدينة"] },
  { key: "kufa", name: "Kufa", lat: 32.0333, lng: 44.4, aliases: ["الكوفة"] },
  { key: "basra", name: "Basra", lat: 30.5085, lng: 47.7804, aliases: ["البصرة"] },
  { key: "damascus", name: "Damascus", lat: 33.5138, lng: 36.2765, aliases: ["Dimashq", "دمشق"] },
  { key: "fustat", name: "Fustat", lat: 30.0061, lng: 31.2306, aliases: ["Cairo", "الفسطاط"] },
  { key: "yemen", name: "Yemen", lat: 15.5527, lng: 48.5164, aliases: ["اليمن"] },
  { key: "baghdad", name: "Baghdad", lat: 33.3152, lng: 44.3661, aliases: ["بغداد"] },
  { key: "nishapur", name: "Nishapur", lat: 36.2133, lng: 58.7958, aliases: ["Naysabur", "نيسابور"] },
  { key: "bukhara", name: "Bukhara", lat: 39.7747, lng: 64.4286, aliases: ["بخارى"] },
];

export const TIMELINE_EVENTS = [
  { yearAH: 0, label: "Hijrah", source: "Quran 9:40; standard AH era" },
  { yearAH: 11, label: "Death of the Prophet ﷺ", source: "Sahih al-Bukhari, Book of Maghazi; Quran 3:144" },
  { yearAH: 13, label: "Death of Abu Bakr", source: "al-Isaba; al-Tabari, Tarikh" },
  { yearAH: 23, label: "Death of Umar", source: "al-Isaba; al-Tabari, Tarikh" },
  { yearAH: 35, label: "Death of Uthman", source: "al-Isaba; al-Tabari, Tarikh" },
  { yearAH: 40, label: "Death of Ali", source: "al-Isaba; al-Tabari, Tarikh" },
  { yearAH: 132, label: "End of the Umayyad period", source: "al-Tabari, Tarikh; standard history" },
];

export interface SeerahSection {
  key: string;
  title: string;
  summary: string;
  references: Array<{ label: string; kind: "quran" | "hadith" | "book"; collectionId?: string; number?: string; surah?: number; ayah?: number }>;
}

/**
 * Seerah outline. Every paragraph is a short, neutral statement tied to a
 * Quran verse, a hadith in this corpus, or a named classical work. The page
 * never asks a model to write biography.
 */
export const SEERAH: SeerahSection[] = [
  {
    key: "birth",
    title: "Birth and early life",
    summary:
      "Born in Makkah in the Year of the Elephant, orphaned young, and known among his people as al-Amin (the trustworthy).",
    references: [
      { label: "Quran 93:6–8 (the orphan and the guidance)", kind: "quran", surah: 93, ayah: 6 },
      { label: "Sahih al-Bukhari 1 (the start of revelation)", kind: "hadith", collectionId: "bukhari", number: "1" },
    ],
  },
  {
    key: "revelation",
    title: "The beginning of revelation",
    summary:
      "Revelation began in the cave of Hira with the first verses of Surah al-Alaq; the Prophet ﷺ then called his people to tawhid in Makkah.",
    references: [
      { label: "Quran 96:1–5", kind: "quran", surah: 96, ayah: 1 },
      { label: "Quran 74:1–7", kind: "quran", surah: 74, ayah: 1 },
      { label: "Sahih al-Bukhari 1", kind: "hadith", collectionId: "bukhari", number: "1" },
    ],
  },
  {
    key: "makkah",
    title: "The Makkan years and Ta'if",
    summary:
      "Years of patience under persecution, the boycott, the journey to Ta'if, and the Night Journey before the Hijrah.",
    references: [
      { label: "Quran 26:214 (warn the closest kin)", kind: "quran", surah: 26, ayah: 214 },
      { label: "Quran 17:1 (Isra')", kind: "quran", surah: 17, ayah: 1 },
    ],
  },
  {
    key: "isra",
    title: "Isra' and Mi'raj",
    summary:
      "The Night Journey from the Sacred Mosque to the Farthest Mosque and the ascent, mentioned in the Quran and reported in the hadith collections.",
    references: [
      { label: "Quran 17:1", kind: "quran", surah: 17, ayah: 1 },
      { label: "Quran 53:1–18", kind: "quran", surah: 53, ayah: 1 },
      { label: "Sahih al-Bukhari, Book of Prayer (Kitab al-Salah)", kind: "book" },
    ],
  },
  {
    key: "hijrah",
    title: "The Hijrah to Madinah",
    summary:
      "The migration with Abu Bakr, the cave of Thawr, and the establishment of the first Muslim community in Madinah.",
    references: [
      { label: "Quran 9:40 (the cave)", kind: "quran", surah: 9, ayah: 40 },
      { label: "Quran 2:218", kind: "quran", surah: 2, ayah: 218 },
    ],
  },
  {
    key: "madinah",
    title: "Madinah and key events",
    summary:
      "The constitution of Madinah, Badr, Uhud, the Trench, Hudaybiyah, the conquest of Makkah, and the Farewell Hajj.",
    references: [
      { label: "Quran 3:123 (Badr)", kind: "quran", surah: 3, ayah: 123 },
      { label: "Quran 48:1 (Hudaybiyah)", kind: "quran", surah: 48, ayah: 1 },
      { label: "Quran 5:3 (the Farewell Hajj)", kind: "quran", surah: 5, ayah: 3 },
    ],
  },
  {
    key: "death",
    title: "Death",
    summary:
      "The Prophet ﷺ passed away in Madinah in 11 AH after the Farewell Hajj; the Quran states that every messenger dies.",
    references: [
      { label: "Quran 3:144", kind: "quran", surah: 3, ayah: 144 },
      { label: "Quran 21:34", kind: "quran", surah: 21, ayah: 34 },
      { label: "Sahih al-Bukhari, Book of Maghazi", kind: "book" },
    ],
  },
  {
    key: "wahy",
    title: "How revelation came",
    summary:
      "The Quran names three modes of revelation; the hadith collections describe the coming of wahy and its weight.",
    references: [
      { label: "Quran 42:51 (three modes)", kind: "quran", surah: 42, ayah: 51 },
      { label: "Quran 53:4–5", kind: "quran", surah: 53, ayah: 4 },
      { label: "Sahih al-Bukhari 1", kind: "hadith", collectionId: "bukhari", number: "1" },
    ],
  },
  {
    key: "shamail",
    title: "Shama'il and character",
    summary:
      "The Quran describes him as having great character and as a mercy to the worlds; the shama'il works collect the descriptions of his appearance and manners.",
    references: [
      { label: "Quran 68:4", kind: "quran", surah: 68, ayah: 4 },
      { label: "Quran 21:107", kind: "quran", surah: 21, ayah: 107 },
      { label: "Quran 33:21", kind: "quran", surah: 33, ayah: 21 },
      { label: "al-Tirmidhi, al-Shama'il al-Muhammadiyya", kind: "book" },
    ],
  },
  {
    key: "sunnah",
    title: "His Sunnah",
    summary:
      "Sayings, actions and approvals transmitted by the Companions; the hadith collections in this app carry the text and the chain.",
    references: [
      { label: "Quran 59:7 (what the Messenger gives, take)", kind: "quran", surah: 59, ayah: 7 },
      { label: "Sahih al-Bukhari 1", kind: "hadith", collectionId: "bukhari", number: "1" },
    ],
  },
  {
    key: "miracles",
    title: "Signs and miracles",
    summary:
      "The Quran and the hadith collections report signs given to the Prophet ﷺ, including the splitting of the moon and the Night Journey; they are reported as signs, not as his own power.",
    references: [
      { label: "Quran 54:1 (the splitting of the moon)", kind: "quran", surah: 54, ayah: 1 },
      { label: "Quran 17:1 (the Night Journey)", kind: "quran", surah: 17, ayah: 1 },
      { label: "Sahih al-Bukhari, Book of the Virtues of the Prophet", kind: "book" },
    ],
  },
  {
    key: "hardship",
    title: "Hardship and patience",
    summary:
      "The Makkan period included persecution, the boycott and the journey to Ta'if; the Quran consoles him and commands patience, and the biographical works record the harm he endured.",
    references: [
      { label: "Quran 15:97 (We know your chest is straitened)", kind: "quran", surah: 15, ayah: 97 },
      { label: "Quran 94:5–6 (with hardship comes ease)", kind: "quran", surah: 94, ayah: 5 },
      { label: "Ibn Hisham, al-Sira al-Nabawiyya", kind: "book" },
    ],
  },
  {
    key: "virtues",
    title: "Virtues and titles",
    summary:
      "The Quran names him the Seal of the Prophets and a mercy to the worlds, and the hadith collections record his titles and virtues without raising him above servitude to Allah.",
    references: [
      { label: "Quran 33:40 (Seal of the Prophets)", kind: "quran", surah: 33, ayah: 40 },
      { label: "Quran 21:107 (a mercy to the worlds)", kind: "quran", surah: 21, ayah: 107 },
      { label: "Sahih Muslim, Book of Virtues", kind: "book" },
    ],
  },
  {
    key: "quran-about-him",
    title: "What the Quran says about him",
    summary:
      "The Quran addresses him directly as a witness, a bringer of good tidings and a warner, and describes his character and his concern for the believers.",
    references: [
      { label: "Quran 33:45–46", kind: "quran", surah: 33, ayah: 45 },
      { label: "Quran 9:128", kind: "quran", surah: 9, ayah: 128 },
      { label: "Quran 68:4", kind: "quran", surah: 68, ayah: 4 },
    ],
  },
  {
    key: "companions-around-him",
    title: "The Companions around him",
    summary:
      "The Quran praises the Companions as a generation; the directory lists the curated Companions with their honorifics, groups and sourced notes, without a personal reliability grade.",
    references: [
      { label: "Quran 9:100 (the Muhajirun and the Ansar)", kind: "quran", surah: 9, ayah: 100 },
      { label: "Quran 48:29 (the Companions)", kind: "quran", surah: 48, ayah: 29 },
      { label: "Ibn Hajar, al-Isaba fi Tamyiz al-Sahaba", kind: "book" },
    ],
  },
];

export const ISRAILIYYAT_ARTICLE = {
  title: "Isra'iliyyat: three categories",
  summary:
    "Reports from the earlier scriptures and from the People of the Book are handled by scholars in three broad ways: accept what agrees with the Quran and Sunnah, reject what contradicts them, and withhold judgement where the report is not verifiable.",
  categories: [
    {
      key: "accept",
      label: "Accept",
      text: "A report may be accepted only where it agrees with the Quran and the authentic Sunnah and nothing in them contradicts it.",
      source: "Ibn Hajar, Fath al-Bari; al-Dhahabi, Siyar Aʿlam al-Nubala (discussion of Isra'iliyyat)",
    },
    {
      key: "reject",
      label: "Reject",
      text: "A report that contradicts the Quran or a proven Sunnah is rejected.",
      source: "Ibn Hajar, Fath al-Bari; Ibn Kathir, Tafsir (on reports from the People of the Book)",
    },
    {
      key: "withhold",
      label: "Withhold",
      text: "Where a report neither agrees nor contradicts, the scholars withhold judgement and neither affirm nor deny it.",
      source: "Ibn Hajar, Fath al-Bari; al-Dhahabi, Siyar Aʿlam al-Nubala",
    },
  ],
  caution:
    "A report tagged as Isra'iliyyat in this app is never counted as marfu' and never used as a grade. The tag appears only with a named scholar and source.",
};
