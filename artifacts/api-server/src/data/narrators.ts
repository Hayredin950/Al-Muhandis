import { PEOPLE_META } from "./people";

export type NarratorGeneration =
  | "Prophet"
  | "Companion"
  | "Tabi'i"
  | "Tabi' al-Tabi'in"
  | "3rd Generation"
  | "4th Generation"
  | "5th Generation"
  | "Unknown";

export type NarratorReliability =
  | "Thiqa Thabt" | "Thiqa Hafiz" | "Thiqa" | "Saduq"
  | "Saduq Yahim" | "Layyin" | "Da'if" | "Da'if Jiddan"
  | "Matruk" | "Kadhdhab" | "Wadda'" | "Unknown" | "Companion" | "Prophet";

export interface ScholarOpinion {
  scholar: string;
  opinion: string;
  grade: NarratorReliability;
}

export interface NarratorEntry {
  id: string;
  name: string;
  nameArabic: string;
  nameNormalized: string[];
  kunya?: string;
  laqab?: string;
  generation: NarratorGeneration;
  bornAH?: number;
  diedAH?: number;
  region: string;
  reliability: NarratorReliability;
  reliabilityArabic: string;
  bio: string;
  weaknessReason?: string;
  scholarsOpinions: ScholarOpinion[];
  teachers: string[];
  students: string[];
  notableFor?: string;
  transmissionMethod?: string;
  /** True for a profile generated from chain data, with no biography yet. */
  isStub?: boolean;
  /** Curated study-entry id when this corpus row backs a hand-written bio. */
  curatedId?: string;
  /** Primary scholarly tier (Task K). */
  tier?: PersonTier;
  /** Every role this person holds; a person may hold several. */
  roles?: PersonRole[];
  /** Honorific used after the name; never invented at render time. */
  honorific?: string;
  /** Companion grouping keys, when sourced. */
  groups?: string[];
}

export type PersonTier =
  | "prophet"
  | "companion"
  | "tabii"
  | "tabi_tabiin"
  | "madhhab_imam"
  | "hadith_compiler"
  | "hadith_critic"
  | "grader"
  | "narrator";

export type PersonRole =
  | "prophet"
  | "companion"
  | "tabii"
  | "tabi_tabiin"
  | "madhhab_imam"
  | "hadith_compiler"
  | "hadith_critic"
  | "grader"
  | "narrator";

/**
 * The Messenger ﷺ is not a narrator and must never be a row in the narrator
 * list, explorer, counts or grade filters. He is kept as a separate entity so
 * chains can still anchor on him and the Seerah page can own his profile.
 */
export const PROPHET: NarratorEntry = {
  id: "prophet",
  name: "Messenger of Allah ﷺ",
  nameArabic: "مُحَمَّدٌ رَسُولُ اللَّهِ ﷺ",
  nameNormalized: ["محمد", "رسول الله", "النبي", "المصطفى", "محمد بن عبد الله"],
  kunya: "Abu al-Qasim",
  generation: "Prophet",
  bornAH: -53,
  diedAH: 11,
  region: "Mecca / Medina",
  reliability: "Prophet",
  reliabilityArabic: "النبي المعصوم",
  bio: "The final Prophet and Messenger of Islam ﷺ, born in Mecca around 570 CE, received revelation at forty, migrated to Medina in 622 CE, and passed away in 632 CE.",
  scholarsOpinions: [],
  teachers: [],
  students: [],
  notableFor: "The source of all Sunnah",
  tier: "prophet",
  roles: ["prophet"],
  honorific: "ﷺ",
};

export const NARRATOR_DB: NarratorEntry[] = [
  // ─── COMPANIONS (SAHABAH) ────────────────────────────────────────────
  {
    id: "abu-huraira",
    name: "Abu Huraira",
    nameArabic: "أَبُو هُرَيْرَةَ",
    nameNormalized: ["أبو هريرة", "ابو هريرة", "عبد الرحمن بن صخر"],
    kunya: "Abu Huraira",
    laqab: "Hafiz al-Sahabah",
    generation: "Companion",
    bornAH: -21,
    diedAH: 58,
    region: "Medina (originally Yemen)",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Abd al-Rahman ibn Sakhr al-Dawsi. The Companion who narrated the most hadiths — over 5,374 in the six books. He accepted Islam in 7 AH and remained in the company of the Prophet ﷺ until his death, dedicating himself entirely to learning and transmitting hadith.",
    scholarsOpinions: [
      { scholar: "Imam al-Bukhari", opinion: "Most prolific narrator of hadith among the Companions", grade: "Companion" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "His memory was divinely blessed by the Prophet's supplication", grade: "Companion" },
    ],
    teachers: ["Prophet Muhammad ﷺ", "Umar ibn al-Khattab", "Aisha", "Ka'b al-Ahbar"],
    students: ["Ibn Shihab al-Zuhri", "Hasan al-Basri", "Ibn Sirin", "Ata ibn Abi Rabah", "Sa'id ibn al-Musayyib"],
    notableFor: "Most prolific hadith narrator; narrated 5,374 hadiths",
  },
  {
    id: "aisha",
    name: "Aisha bint Abi Bakr",
    nameArabic: "عَائِشَةُ بِنْتُ أَبِي بَكْرٍ",
    nameNormalized: ["عائشة", "عاىشة", "أم المؤمنين عائشة"],
    kunya: "Umm Abdillah",
    generation: "Companion",
    bornAH: -9,
    diedAH: 58,
    region: "Medina",
    reliability: "Companion",
    reliabilityArabic: "أم المؤمنين",
    bio: "Wife of the Prophet ﷺ and daughter of Abu Bakr al-Siddiq. One of the greatest transmitters of hadith (2,210 hadiths). She was known for her exceptional intelligence, memory, and deep understanding of Islamic law. She corrected many Companions on matters of fiqh.",
    scholarsOpinions: [
      { scholar: "Imam al-Nawawi", opinion: "A third of the religion has been transmitted through her", grade: "Companion" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "She surpassed all the Mothers of the Believers in narrating hadith", grade: "Companion" },
    ],
    teachers: ["Prophet Muhammad ﷺ", "Abu Bakr al-Siddiq", "Fatima al-Zahra"],
    students: ["Urwa ibn al-Zubayr", "Masruq ibn al-Ajda", "Alqama ibn Qays", "Ibn Abi Mulayka"],
    notableFor: "Narrated 2,210 hadiths; primary source for domestic Sunnah",
  },
  {
    id: "anas-ibn-malik",
    name: "Anas ibn Malik",
    nameArabic: "أَنَسُ بْنُ مَالِكٍ",
    nameNormalized: ["أنس بن مالك", "انس بن مالك"],
    kunya: "Abu Hamza",
    generation: "Companion",
    bornAH: -10,
    diedAH: 93,
    region: "Medina / Basra",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Served the Prophet ﷺ for 10 years from age 9 until the Prophet's death. One of the last surviving Companions. Narrated 2,286 hadiths. The Prophet ﷺ made supplication for him: 'O Allah, give him wealth and children, and bless him in it.'",
    scholarsOpinions: [
      { scholar: "Imam al-Bukhari", opinion: "One of the most reliable Companions in transmission", grade: "Companion" },
    ],
    teachers: ["Prophet Muhammad ﷺ", "Abu Bakr", "Umar", "Uthman", "Ali", "Aisha"],
    students: ["Ibn Shihab al-Zuhri", "Hasan al-Basri", "Qatada", "Thabit al-Bunani", "Ibn Sirin"],
    notableFor: "Servant of the Prophet ﷺ for 10 years; narrated 2,286 hadiths",
  },
  {
    id: "ibn-umar",
    name: "Abdullah ibn Umar",
    nameArabic: "عَبْدُ اللَّهِ بْنُ عُمَرَ",
    nameNormalized: ["عبد الله بن عمر", "ابن عمر", "عبد الله بن عمر بن الخطاب"],
    kunya: "Abu Abd al-Rahman",
    generation: "Companion",
    bornAH: -10,
    diedAH: 73,
    region: "Mecca / Medina",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Son of Umar ibn al-Khattab. One of the most prolific narrators (2,630 hadiths). Known for his extreme caution in narrating, his strict adherence to the Sunnah, and his refusal to add anything beyond what he heard. He was famous for following the Prophet's every practice meticulously.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Among the most reliable Companions; extremely cautious in narrating", grade: "Companion" },
    ],
    teachers: ["Prophet Muhammad ﷺ", "Abu Bakr", "Umar", "Uthman", "Aisha"],
    students: ["Nafi'", "Salim ibn Abdillah", "Ibn Shihab al-Zuhri", "Mujahid"],
    notableFor: "Most cautious Companion in narration; 2,630 hadiths",
  },
  {
    id: "ibn-abbas",
    name: "Abdullah ibn Abbas",
    nameArabic: "عَبْدُ اللَّهِ بْنُ عَبَّاسٍ",
    nameNormalized: ["عبد الله بن عباس", "ابن عباس", "عبد الله بن عباس بن عبد المطلب"],
    kunya: "Abu al-Abbas",
    laqab: "Turjuman al-Quran",
    generation: "Companion",
    bornAH: -3,
    diedAH: 68,
    region: "Mecca / Taif",
    reliability: "Companion",
    reliabilityArabic: "حبر الأمة وترجمان القرآن",
    bio: "Cousin of the Prophet ﷺ and the greatest Quranic exegete among the Companions. The Prophet ﷺ made dua for him: 'O Allah, give him understanding in religion and teach him interpretation.' Narrated 1,660 hadiths. Known as the 'Ocean' for his vast knowledge.",
    scholarsOpinions: [
      { scholar: "Imam al-Nawawi", opinion: "Chief interpreter of the Quran among the Companions", grade: "Companion" },
      { scholar: "Imam al-Shafi'i", opinion: "All tafseer traces back to Ibn Abbas", grade: "Companion" },
    ],
    teachers: ["Prophet Muhammad ﷺ", "Abu Bakr", "Umar", "Ali", "Ubayy ibn Ka'b"],
    students: ["Sa'id ibn Jubayr", "Ata ibn Abi Rabah", "Mujahid ibn Jabr", "Ikrama"],
    notableFor: "Greatest Quran interpreter; 1,660 hadiths; 'Ocean of knowledge'",
  },
  {
    id: "umar-ibn-khattab",
    name: "Umar ibn al-Khattab",
    nameArabic: "عُمَرُ بْنُ الْخَطَّابِ",
    nameNormalized: ["عمر بن الخطاب", "عمر", "امير المؤمنين عمر"],
    kunya: "Abu Hafs",
    laqab: "al-Faruq",
    generation: "Companion",
    bornAH: -40,
    diedAH: 23,
    region: "Mecca / Medina",
    reliability: "Companion",
    reliabilityArabic: "أمير المؤمنين",
    bio: "Second Caliph of Islam. Accepted Islam in 6 BH. Known for his strength, justice, and political genius. Narrated 537 hadiths. His conversion strengthened the early Muslim community. The Prophet ﷺ said: 'If there were a prophet after me, it would have been Umar.'",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Ibn Abbas", "Ibn Umar", "Aisha", "Abu Huraira"],
    notableFor: "Second Caliph; al-Faruq; 537 hadiths",
  },
  {
    id: "ali-ibn-abi-talib",
    name: "Ali ibn Abi Talib",
    nameArabic: "عَلِيُّ بْنُ أَبِي طَالِبٍ",
    nameNormalized: ["علي بن ابي طالب", "علي", "امير المؤمنين علي"],
    kunya: "Abu al-Hasan",
    laqab: "Asad Allah al-Ghalib",
    generation: "Companion",
    bornAH: -23,
    diedAH: 40,
    region: "Mecca / Medina / Kufa",
    reliability: "Companion",
    reliabilityArabic: "أمير المؤمنين",
    bio: "Cousin and son-in-law of the Prophet ﷺ. Fourth Caliph of Islam. One of the earliest Muslims. Known for his bravery, knowledge, and eloquence. Narrated 536 hadiths. The Prophet ﷺ said about him: 'I am the city of knowledge and Ali is its gate.'",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ", "Abu Bakr", "Umar"],
    students: ["Ibn Abbas", "Ibn Masud", "Hasan al-Basri", "Muhammad al-Hanafiyya"],
    notableFor: "Fourth Caliph; Gate of Knowledge; 536 hadiths",
  },
  {
    id: "abu-bakr",
    name: "Abu Bakr al-Siddiq",
    nameArabic: "أَبُو بَكْرٍ الصِّدِّيقُ",
    nameNormalized: ["أبو بكر", "ابو بكر", "ابو بكر الصديق", "عبد الله بن ابي قحافة"],
    kunya: "Abu Bakr",
    laqab: "al-Siddiq",
    generation: "Companion",
    bornAH: -50,
    diedAH: 13,
    region: "Mecca / Medina",
    reliability: "Companion",
    reliabilityArabic: "أمير المؤمنين",
    bio: "First Caliph of Islam and closest companion of the Prophet ﷺ. The first adult male to embrace Islam. His daughter Aisha was the Prophet's wife. Narrated 142 hadiths. Known as al-Siddiq (the Truthful) for his immediate confirmation of the Night Journey.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Umar", "Uthman", "Ali", "Aisha", "Ibn Abbas"],
    notableFor: "First Caliph; al-Siddiq; companion in the Cave",
  },
  {
    id: "jabir-ibn-abdillah",
    name: "Jabir ibn Abdullah al-Ansari",
    nameArabic: "جَابِرُ بْنُ عَبْدِ اللَّهِ الأَنْصَارِيُّ",
    nameNormalized: ["جابر بن عبد الله", "جابر بن عبد الله الانصاري", "جابر"],
    kunya: "Abu Abdillah",
    generation: "Companion",
    bornAH: -16,
    diedAH: 78,
    region: "Medina",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "One of the Ansar Companions who gave the Pledge of Aqaba. Narrated 1,540 hadiths. Accompanied the Prophet ﷺ on 19 military expeditions. One of the later surviving Companions who transmitted to Tabi'in scholars.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ", "Abu Bakr", "Umar", "Ali"],
    students: ["Ibn Shihab al-Zuhri", "Amr ibn Dinar", "Abu al-Zubayr", "Ata ibn Abi Rabah"],
    notableFor: "1,540 hadiths; 19 military expeditions with the Prophet",
  },
  {
    id: "abu-said-khudri",
    name: "Abu Sa'id al-Khudri",
    nameArabic: "أَبُو سَعِيدٍ الْخُدْرِيُّ",
    nameNormalized: ["أبو سعيد الخدري", "ابو سعيد الخدري", "سعد بن مالك الخدري"],
    kunya: "Abu Sa'id",
    generation: "Companion",
    bornAH: -13,
    diedAH: 74,
    region: "Medina",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Sa'd ibn Malik ibn Sinan al-Khazraji. Participated in twelve military expeditions. One of the later Companions who narrated extensively (1,170 hadiths). Known for his frank transmission of hadiths about Islamic governance and jurisprudence.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ", "Abu Bakr", "Umar", "Ali", "Zayd ibn Thabit"],
    students: ["Ibn Shihab al-Zuhri", "Ata ibn Abi Rabah", "Abu Salama ibn Abd al-Rahman"],
    notableFor: "1,170 hadiths; key source for hadiths on governance",
  },

  // ─── MAJOR TABI'IN ───────────────────────────────────────────────────
  {
    id: "said-ibn-musayyib",
    name: "Sa'id ibn al-Musayyib",
    nameArabic: "سَعِيدُ بْنُ الْمُسَيَّبِ",
    nameNormalized: ["سعيد بن المسيب", "سعيد بن مسيب"],
    kunya: "Abu Muhammad",
    generation: "Tabi'i",
    bornAH: 15,
    diedAH: 94,
    region: "Medina",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت إمام",
    bio: "Chief of the Tabi'in and the greatest jurist of Medina. Memorized all Umar's rulings. Married his daughter to the poor to protect her from the Caliph. Known for extreme accuracy and refused to narrate except what he was certain of.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "The most reliable of the Tabi'in — his mursal hadiths are acceptable", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Chief of the Tabi'in in knowledge and righteousness", grade: "Thiqa Thabt" },
      { scholar: "Imam al-Nawawi", opinion: "His mursal hadiths are among the most acceptable", grade: "Thiqa Thabt" },
    ],
    teachers: ["Abu Huraira", "Aisha", "Ibn Abbas", "Zayd ibn Thabit", "Umar ibn al-Khattab"],
    students: ["Ibn Shihab al-Zuhri", "Yahya ibn Sa'id al-Ansari", "Qatada", "Amr ibn Dinar"],
    notableFor: "Chief of Tabi'in; father-in-law of Ibn Shihab al-Zuhri",
    transmissionMethod: "Primarily heard from Companions directly",
  },
  {
    id: "urwa-ibn-zubayr",
    name: "Urwa ibn al-Zubayr",
    nameArabic: "عُرْوَةُ بْنُ الزُّبَيْرِ",
    nameNormalized: ["عروة بن الزبير", "عروة"],
    kunya: "Abu Abdillah",
    generation: "Tabi'i",
    bornAH: 23,
    diedAH: 94,
    region: "Medina",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "Nephew of Aisha bint Abi Bakr and son of al-Zubayr ibn al-Awwam. The primary transmitter of Aisha's knowledge. One of the seven jurists of Medina. His transmission from Aisha forms the backbone of hadiths about the Prophet's household.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad", opinion: "Trustworthy, firm — one of the seven jurists of Medina", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt, Faqih", grade: "Thiqa Thabt" },
    ],
    teachers: ["Aisha", "Abu Huraira", "Ibn Abbas", "Ibn Umar", "Abd al-Rahman ibn Awf"],
    students: ["Ibn Shihab al-Zuhri", "Hisham ibn Urwa", "Yahya ibn Sa'id al-Ansari", "Abu al-Aswad"],
    notableFor: "Primary transmitter of Aisha's hadiths; one of Seven Medina Jurists",
  },
  {
    id: "zuhri",
    name: "Ibn Shihab al-Zuhri",
    nameArabic: "ابْنُ شِهَابٍ الزُّهْرِيُّ",
    nameNormalized: ["ابن شهاب الزهري", "الزهري", "محمد بن مسلم الزهري", "ابن شهاب"],
    kunya: "Abu Bakr",
    laqab: "al-Zuhri",
    generation: "Tabi'i",
    bornAH: 51,
    diedAH: 124,
    region: "Medina / Syria",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت متقن",
    bio: "Muhammad ibn Muslim ibn Ubaydillah al-Zuhri. The most important Tabi'i hadith scholar and the first to systematically collect hadith by Caliph Umar ibn Abd al-Aziz's order. Called 'the mine of knowledge.' His chains appear in virtually every major hadith collection.",
    scholarsOpinions: [
      { scholar: "Imam Malik", opinion: "The scholars of knowledge are unanimous on his reliability and excellence", grade: "Thiqa Thabt" },
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "The most reliable transmitter of hadith in the Hejaz and Syria", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thabt, the most precise in hadith", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz Mutqin — the Imam of Imams in hadith transmission", grade: "Thiqa Hafiz" },
    ],
    teachers: ["Sa'id ibn al-Musayyib", "Urwa ibn al-Zubayr", "Abu Salama ibn Abd al-Rahman", "Anas ibn Malik"],
    students: ["Malik ibn Anas", "Sufyan ibn Uyayna", "Sufyan al-Thawri", "Layth ibn Sa'd", "Yahya ibn Sa'id al-Ansari"],
    notableFor: "First systematic hadith collector; appears in virtually every major chain",
    transmissionMethod: "Heard from elders of Medina directly; also used 'an-'an",
  },
  {
    id: "nafi",
    name: "Nafi' (mawla Ibn Umar)",
    nameArabic: "نَافِعٌ مَوْلَى ابْنِ عُمَرَ",
    nameNormalized: ["نافع", "نافع مولى ابن عمر", "نافع مولى عبد الله بن عمر"],
    kunya: "Abu Abdillah",
    generation: "Tabi'i",
    bornAH: 40,
    diedAH: 117,
    region: "Medina",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "Freed slave (mawla) of Abdullah ibn Umar. The most important transmitter from Ibn Umar. The chain Malik→Nafi'→Ibn Umar was called the 'Golden Chain' (Silsila al-Dhahab) by Imam Ahmad ibn Hanbal — the most authentic chain in existence.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "The most authentic chain of transmission: Malik from Nafi' from Ibn Umar", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — the key link in the Golden Chain", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa", grade: "Thiqa Thabt" },
    ],
    teachers: ["Abdullah ibn Umar", "Aisha", "Abu Huraira", "Ibn Abbas"],
    students: ["Malik ibn Anas", "Ayyub al-Sakhtiyani", "Ibn Awn", "Ubaydillah ibn Umar"],
    notableFor: "Key link in the 'Golden Chain' Malik→Nafi'→Ibn Umar",
    transmissionMethod: "Heard directly from Ibn Umar for decades",
  },
  {
    id: "alqama-ibn-waqqas",
    name: "Alqama ibn Waqas al-Laythi",
    nameArabic: "عَلْقَمَةُ بْنُ وَقَّاصٍ اللَّيْثِيُّ",
    nameNormalized: ["علقمة بن وقاص", "علقمة بن وقاص الليثي", "علقمة"],
    kunya: "Abu Wahb",
    generation: "Tabi'i",
    bornAH: 0,
    diedAH: 75,
    region: "Medina",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "A Tabi'i from Medina who heard directly from Umar ibn al-Khattab. He is the narrator of the famous hadith of intentions (Hadith al-Niyya) which is the first hadith of Sahih al-Bukhari. Known as a reliable transmitter of Umar's narrations.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — reliable narrator from Umar ibn al-Khattab", grade: "Thiqa" },
      { scholar: "Imam al-Nawawi", opinion: "Reliable Tabi'i narrator", grade: "Thiqa" },
    ],
    teachers: ["Umar ibn al-Khattab", "Abd al-Rahman ibn Awf"],
    students: ["Muhammad ibn Ibrahim al-Taymi", "Sa'id ibn al-Musayyib"],
    notableFor: "Narrator of Hadith al-Niyya (Bukhari #1); heard directly from Umar",
  },
  {
    id: "muhammad-ibrahim-taymi",
    name: "Muhammad ibn Ibrahim al-Taymi",
    nameArabic: "مُحَمَّدُ بْنُ إِبْرَاهِيمَ التَّيْمِيُّ",
    nameNormalized: ["محمد بن إبراهيم التيمي", "محمد بن ابراهيم التيمي", "محمد بن ابراهيم"],
    kunya: "Abu Abdillah",
    generation: "Tabi'i",
    bornAH: 50,
    diedAH: 120,
    region: "Medina",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "A reliable Medinan Tabi'i who transmitted from Alqama ibn Waqas. He is the crucial link in the chain of the hadith of intentions (Bukhari #1), hearing it from Alqama who heard it from Umar. Known as a reliable, precise narrator.",
    scholarsOpinions: [
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa — reliable narrator", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Alqama ibn Waqas al-Laythi", "Sa'id ibn al-Musayyib", "Ata ibn Abi Rabah"],
    students: ["Yahya ibn Sa'id al-Ansari", "Ibn Shihab al-Zuhri"],
    notableFor: "Key transmitter of Hadith al-Niyya chain",
  },
  {
    id: "hasan-basri",
    name: "Hasan al-Basri",
    nameArabic: "الْحَسَنُ الْبَصْرِيُّ",
    nameNormalized: ["الحسن البصري", "الحسن بن ابي الحسن", "حسن البصري"],
    kunya: "Abu Sa'id",
    generation: "Tabi'i",
    bornAH: 21,
    diedAH: 110,
    region: "Basra",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة إمام",
    bio: "One of the greatest scholars, preachers, and mystics of early Islam. Born in Medina, raised partly in the Prophet's household. The undisputed Imam of Basra in his time. However, scholars note he practiced tadlis (concealment of hearing) and some of his mursal narrations are weak.",
    weaknessReason: "Known for tadlis (concealing whether he heard directly) — he sometimes used 'an without having heard directly. Some of his narrations from Companions he never met are considered mursal.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "Trustworthy Imam, but practiced tadlis", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Faqih Mashhur — but his mursal narrations require careful verification", grade: "Thiqa" },
      { scholar: "Ibn Sa'd", opinion: "Imam of his time, but he mixed with those he heard from and those he didn't", grade: "Thiqa" },
    ],
    teachers: ["Abu Huraira", "Anas ibn Malik", "Jabir ibn Abdillah", "Ibn Abbas"],
    students: ["Qatada ibn Di'ama", "Ayyub al-Sakhtiyani", "Shu'ba ibn al-Hajjaj"],
    notableFor: "Greatest preacher and mystic of Tabi'in; Imam of Basra",
    transmissionMethod: "Used both direct hearing (sami'tu) and indirect ('an) — requires careful examination",
  },
  {
    id: "ata-ibn-abi-rabah",
    name: "Ata ibn Abi Rabah",
    nameArabic: "عَطَاءُ بْنُ أَبِي رَبَاحٍ",
    nameNormalized: ["عطاء بن ابي رباح", "عطاء", "عطاء بن ابي رباح المكي"],
    kunya: "Abu Muhammad",
    generation: "Tabi'i",
    bornAH: 27,
    diedAH: 114,
    region: "Mecca",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "The chief Mufti of Mecca for decades. Freed slave who became the greatest religious authority in the Hijaz. The Caliph Sulayman ibn Abd al-Malik asked his people to consult Ata on religious matters. However, he narrated some weak hadiths in his later years.",
    weaknessReason: "His later narrations (after advanced old age) became mixed. Scholars note some of his hadiths from Jabir and Ibn Abbas may be mursal.",
    scholarsOpinions: [
      { scholar: "Ibn Ma'in", opinion: "Thiqa — absolutely reliable", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Faqih Fadil — but some late narrations are mixed", grade: "Thiqa" },
      { scholar: "Imam Ahmad", opinion: "Reliable in his narrations from Ibn Abbas", grade: "Thiqa" },
    ],
    teachers: ["Ibn Abbas", "Ibn Umar", "Jabir ibn Abdillah", "Abu Huraira", "Aisha"],
    students: ["Amr ibn Dinar", "Ibn Jurayj", "Ibn Shihab al-Zuhri"],
    notableFor: "Chief Mufti of Mecca; greatest jurist of his era in Hijaz",
  },
  {
    id: "qatada",
    name: "Qatada ibn Di'ama",
    nameArabic: "قَتَادَةُ بْنُ دِعَامَةَ",
    nameNormalized: ["قتادة بن دعامة", "قتادة", "قتادة السدوسي"],
    kunya: "Abu al-Khattab",
    generation: "Tabi'i",
    bornAH: 61,
    diedAH: 118,
    region: "Basra",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Great scholar of Quran and hadith in Basra. Born blind. Memorized the Quran, hadith, Arabic poetry, and genealogy with extraordinary recall. Known for practicing tadlis (using 'an without specifying if he heard directly).",
    weaknessReason: "Known as a mudallis — practiced tadlis by using 'an without specifying that he heard directly. His 'an narrations require caution; only those explicitly confirmed with sami'tu are fully accepted.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad", opinion: "Thiqa, Hafiz — but known mudallis, use caution with 'an", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — but Category 3 mudallis", grade: "Thiqa" },
      { scholar: "Shu'ba ibn al-Hajjaj", opinion: "I never saw anyone with more precision in hadith", grade: "Thiqa Thabt" },
    ],
    teachers: ["Anas ibn Malik", "Hasan al-Basri", "Sa'id ibn al-Musayyib", "Ibn Sirin"],
    students: ["Shu'ba ibn al-Hajjaj", "Hisham al-Dastawa'i", "Sa'id ibn Abi Aruba"],
    notableFor: "Blind Hafiz of Basra; known mudallis",
    transmissionMethod: "Some tadlis present — 'an narrations require verification",
  },

  // ─── 3RD GENERATION TRANSMITTERS (ATBA' AL-TABI'IN) ────────────────
  {
    id: "yahya-said-ansari",
    name: "Yahya ibn Sa'id al-Ansari",
    nameArabic: "يَحْيَى بْنُ سَعِيدٍ الأَنْصَارِيُّ",
    nameNormalized: ["يحيى بن سعيد الانصاري", "يحيى بن سعيد", "يحيى الانصاري"],
    kunya: "Abu Sa'id",
    generation: "Tabi' al-Tabi'in",
    bornAH: 64,
    diedAH: 144,
    region: "Medina / Baghdad",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "Chief judge of Medina, later of Baghdad under Caliph al-Mansur. One of the most reliable transmitters from the Tabi'in. Appears in the chain of Bukhari #1, hearing from Muhammad ibn Ibrahim al-Taymi. His reliability is unquestioned by all hadith scholars.",
    scholarsOpinions: [
      { scholar: "Imam Malik", opinion: "He was one of the greatest scholars of Medina", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa — no doubt whatsoever", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt, Imam of Medina", grade: "Thiqa Thabt" },
    ],
    teachers: ["Muhammad ibn Ibrahim al-Taymi", "Sa'id ibn al-Musayyib", "Anas ibn Malik", "Ibn Shihab al-Zuhri"],
    students: ["Malik ibn Anas", "Sufyan al-Thawri", "Sufyan ibn Uyayna", "Hisham ibn Urwa"],
    notableFor: "Chief Judge of Medina; key link in chains of Bukhari and Muslim",
  },
  {
    id: "malik-ibn-anas",
    name: "Malik ibn Anas",
    nameArabic: "مَالِكُ بْنُ أَنَسٍ",
    nameNormalized: ["مالك بن أنس", "مالك", "مالك بن انس"],
    kunya: "Abu Abdillah",
    laqab: "Imam Dar al-Hijra",
    generation: "Tabi' al-Tabi'in",
    bornAH: 93,
    diedAH: 179,
    region: "Medina",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حجة إمام دار الهجرة",
    bio: "Founder of the Maliki school of law. Imam of Medina for over 60 years. Compiler of the Muwatta — the earliest surviving hadith collection. He was so careful that he rejected 900 hadiths from his own teachers as insufficient. The 'Golden Chain' (Malik→Nafi'→Ibn Umar) passes through him.",
    scholarsOpinions: [
      { scholar: "Imam al-Shafi'i", opinion: "Malik is the Proof of Allah upon His creation after the Tabi'in", grade: "Thiqa Thabt" },
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "There is no book on the face of the earth after the Quran more authentic than Malik's Muwatta", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz Imam Dar al-Hijra — the Imam of Imams", grade: "Thiqa Hafiz" },
    ],
    teachers: ["Yahya ibn Sa'id al-Ansari", "Ibn Shihab al-Zuhri", "Nafi'", "Sa'id ibn al-Musayyib"],
    students: ["Imam al-Shafi'i", "Sufyan ibn Uyayna", "Abd al-Rahman ibn Mahdi", "Yahya ibn Sa'id al-Qattan"],
    notableFor: "Founder Maliki school; compiled Muwatta; Golden Chain passes through him",
  },
  {
    id: "sufyan-ibn-uyayna",
    name: "Sufyan ibn Uyayna",
    nameArabic: "سُفْيَانُ بْنُ عُيَيْنَةَ",
    nameNormalized: ["سفيان بن عيينة", "سفيان", "سفيان بن عيينة الهلالي"],
    kunya: "Abu Muhammad",
    generation: "Tabi' al-Tabi'in",
    bornAH: 107,
    diedAH: 198,
    region: "Kufa / Mecca",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حافظ",
    bio: "One of the greatest hadith scholars of Mecca. The key transmitter from Ibn Shihab al-Zuhri and from Yahya ibn Sa'id al-Ansari. Appears in the chain of Bukhari #1. Known for his extraordinary memory and for explaining the meanings of hadith profoundly.",
    scholarsOpinions: [
      { scholar: "Imam al-Shafi'i", opinion: "If not for Malik and Sufyan ibn Uyayna, the knowledge of the Hejaz would have been lost", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thabt — one of the greatest", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz Faqih Imam", grade: "Thiqa Hafiz" },
    ],
    teachers: ["Yahya ibn Sa'id al-Ansari", "Ibn Shihab al-Zuhri", "Amr ibn Dinar", "Abu al-Zubayr"],
    students: ["Imam al-Shafi'i", "Ahmad ibn Hanbal", "Yahya ibn Ma'in", "Al-Humaidi"],
    notableFor: "Greatest hadith scholar of Mecca; key link in Bukhari chains",
  },
  {
    id: "sufyan-thawri",
    name: "Sufyan al-Thawri",
    nameArabic: "سُفْيَانُ الثَّوْرِيُّ",
    nameNormalized: ["سفيان الثوري", "سفيان بن سعيد الثوري"],
    kunya: "Abu Abdillah",
    laqab: "Amir al-Mu'minin fi al-Hadith",
    generation: "Tabi' al-Tabi'in",
    bornAH: 97,
    diedAH: 161,
    region: "Kufa",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حافظ إمام",
    bio: "Called 'Commander of the Faithful in Hadith' for his extraordinary precision. Jurist, ascetic, and the greatest hadith scholar of Kufa. Known for extreme precision — he would retract hadiths he doubted. His known weaknesses: he practiced tadlis with some narrations.",
    weaknessReason: "Known to practice some degree of tadlis; however his explicit hearings (sami'tu/haddathana) are unanimously accepted.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "He is the most reliable human after the Tabi'in; Amir al-Mu'minin fi al-Hadith", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa — no one comparable in Kufa", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz Faqih Imam — known to practice tadlis", grade: "Thiqa Hafiz" },
    ],
    teachers: ["Abi Ishaq al-Sabi'i", "Mansur ibn al-Mu'tamir", "Ibn Shihab al-Zuhri", "Hisham ibn Urwa"],
    students: ["Shu'ba ibn al-Hajjaj", "Wakee' ibn al-Jarrah", "Abd al-Rahman ibn Mahdi"],
    notableFor: "Amir al-Mu'minin fi al-Hadith; greatest Kufan hadith scholar",
    transmissionMethod: "Some tadlis in later transmissions; direct hearing fully accepted",
  },
  {
    id: "shu-ba",
    name: "Shu'ba ibn al-Hajjaj",
    nameArabic: "شُعْبَةُ بْنُ الْحَجَّاجِ",
    nameNormalized: ["شعبة بن الحجاج", "شعبة", "أبو بسطام"],
    kunya: "Abu Bistam",
    laqab: "Amir al-Mu'minin fi al-Hadith",
    generation: "Tabi' al-Tabi'in",
    bornAH: 82,
    diedAH: 160,
    region: "Wasit / Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حافظ",
    bio: "Pioneer of the science of narrator criticism (al-Jarh wa al-Ta'dil). First to formally examine and reject narrators. Known for extreme strictness — he rejected hadiths from hundreds of narrators. His transmission from reliable narrators is considered among the highest quality.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "He is the most precise person in al-jarh wa al-ta'dil", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "In every collection, Shu'ba's transmission is stronger", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz Mutqin — pioneer of narrator criticism", grade: "Thiqa Hafiz" },
    ],
    teachers: ["Qatada", "Mansur ibn al-Mu'tamir", "Amr ibn Dinar", "Ibn Shihab al-Zuhri"],
    students: ["Yahya ibn Sa'id al-Qattan", "Abd al-Rahman ibn Mahdi", "Waki' ibn al-Jarrah"],
    notableFor: "Pioneer of Jarh wa Ta'dil; most stringent narrator critic",
  },
  {
    id: "humaidi",
    name: "Al-Humaidi (Abdullah ibn al-Zubayr)",
    nameArabic: "الْحُمَيْدِيُّ عَبْدُ اللَّهِ بْنُ الزُّبَيْرِ",
    nameNormalized: ["الحميدي", "الحميدي عبد الله بن الزبير", "عبد الله بن الزبير الحميدي", "حميدي"],
    kunya: "Abu Bakr",
    generation: "4th Generation",
    bornAH: 135,
    diedAH: 219,
    region: "Mecca / Baghdad",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت إمام",
    bio: "The first teacher of Imam al-Bukhari. His Musnad al-Humaidi is one of the earliest organized hadith compilations. A student of Sufyan ibn Uyayna and Imam al-Shafi'i. He is the very first narrator in Sahih al-Bukhari (Bukhari #1 starts with 'Haddathana al-Humaidi').",
    scholarsOpinions: [
      { scholar: "Imam al-Dhahabi", opinion: "Thiqa Hafiz Imam — Imam al-Bukhari's first and most trusted teacher", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Faqih — the opening of Bukhari's chain speaks to his reliability", grade: "Thiqa Thabt" },
      { scholar: "Abu Hatim al-Razi", opinion: "Thiqa Imam — trustworthy and authoritative", grade: "Thiqa Thabt" },
    ],
    teachers: ["Sufyan ibn Uyayna", "Imam al-Shafi'i", "Hisham ibn Sulayman al-Makhzumi"],
    students: ["Imam al-Bukhari", "Abu Dawud al-Sijistani", "Ahmad ibn Muhammad al-Marwazi"],
    notableFor: "First narrator of Sahih al-Bukhari; Bukhari's first teacher",
  },
  {
    id: "layth-ibn-sad",
    name: "Layth ibn Sa'd",
    nameArabic: "اللَّيْثُ بْنُ سَعْدٍ",
    nameNormalized: ["الليث بن سعد", "ليث بن سعد"],
    kunya: "Abu al-Harith",
    generation: "Tabi' al-Tabi'in",
    bornAH: 94,
    diedAH: 175,
    region: "Egypt",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حافظ",
    bio: "Imam of Egypt in his time. Imam al-Shafi'i said he was more learned in Islamic law than Imam Malik, but his students did not preserve his legal school. Known for his extraordinary generosity — he gave away enormous wealth in charity while maintaining meticulous scholarship.",
    scholarsOpinions: [
      { scholar: "Imam al-Shafi'i", opinion: "Layth is more learned in fiqh than Malik, but his students let his knowledge perish", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa — one of the greatest", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Faqih Imam", grade: "Thiqa Thabt" },
    ],
    teachers: ["Ibn Shihab al-Zuhri", "Ibn Abi Mulayka", "Nafi'"],
    students: ["Abdullah ibn al-Mubarak", "Ibn Wahb", "Ibn Bukayr"],
    notableFor: "Imam of Egypt; considered equal to Malik in jurisprudence",
  },
  {
    id: "hisham-ibn-urwa",
    name: "Hisham ibn Urwa",
    nameArabic: "هِشَامُ بْنُ عُرْوَةَ",
    nameNormalized: ["هشام بن عروة", "هشام بن عروة بن الزبير"],
    kunya: "Abu al-Mundhir",
    generation: "Tabi' al-Tabi'in",
    bornAH: 61,
    diedAH: 146,
    region: "Medina / Baghdad",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Son of Urwa ibn al-Zubayr and primary transmitter of his father's knowledge. Key narrator in the chains of Aisha's hadiths. However, scholars note that after his move to Iraq (Baghdad), some of his narrations became mixed — his early Medinan narrations are more reliable.",
    weaknessReason: "After moving to Iraq in his old age, his narrations became confused. Imam Malik criticized him: 'He narrated hadiths to us in Medina that he did not narrate to the Iraqis, and hadiths to the Iraqis that he did not narrate to us.' His Iraqi transmissions require more scrutiny.",
    scholarsOpinions: [
      { scholar: "Imam Malik", opinion: "His Medinan narrations are reliable; his Iraqi narrations concern me", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Trustworthy (thiqa) in general", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — but his Iraqi narrations are of slightly lower quality than Medinan ones", grade: "Thiqa" },
    ],
    teachers: ["Urwa ibn al-Zubayr (his father)", "Sa'id ibn al-Musayyib", "Ibn Shihab al-Zuhri"],
    students: ["Malik ibn Anas", "Sufyan al-Thawri", "Sufyan ibn Uyayna", "Wakee'"],
    notableFor: "Primary transmitter of Aisha's hadiths via his father Urwa",
    transmissionMethod: "Medinan narrations fully reliable; Iraqi narrations require care",
  },

  // ─── MAJOR HADITH COMPILERS' GENERATION ─────────────────────────────
  {
    id: "ahmad-ibn-hanbal",
    name: "Ahmad ibn Hanbal",
    nameArabic: "أَحْمَدُ بْنُ حَنْبَلٍ",
    nameNormalized: ["أحمد بن حنبل", "احمد بن حنبل", "الإمام أحمد"],
    kunya: "Abu Abdillah",
    laqab: "Imam Ahl al-Sunna",
    generation: "4th Generation",
    bornAH: 164,
    diedAH: 241,
    region: "Baghdad",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حجة إمام",
    bio: "Founder of the Hanbali school of law. Author of the Musnad — the largest hadith collection with over 27,000 hadiths. Endured torture and imprisonment for refusing to declare the Quran created. The greatest hadith authority of his age.",
    scholarsOpinions: [
      { scholar: "Imam al-Shafi'i", opinion: "I left Baghdad and left no one behind more pious, more learned, or more God-fearing than Ahmad", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz Hujja — Imam Ahl al-Sunna", grade: "Thiqa Hafiz" },
    ],
    teachers: ["Sufyan ibn Uyayna", "Wakee' ibn al-Jarrah", "Imam al-Shafi'i", "Yahya ibn Sa'id al-Qattan"],
    students: ["Al-Bukhari", "Muslim ibn al-Hajjaj", "Abu Dawud", "Al-Tirmidhi", "Ibn Majah"],
    notableFor: "Founder Hanbali school; compiled Musnad Ahmad (27,000+ hadiths)",
  },
  {
    id: "yahya-ibn-main",
    name: "Yahya ibn Ma'in",
    nameArabic: "يَحْيَى بْنُ مَعِينٍ",
    nameNormalized: ["يحيى بن معين", "يحيى بن مين", "ابن معين"],
    kunya: "Abu Zakariyya",
    generation: "4th Generation",
    bornAH: 158,
    diedAH: 233,
    region: "Baghdad",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة إمام حافظ الجرح والتعديل",
    bio: "The greatest expert in narrator criticism (Jarh wa Ta'dil) of his time. His assessments of narrators form the backbone of classical hadith criticism. He evaluated over 10,000 narrators during his lifetime. Inherited a fortune from his father and spent it all collecting hadith.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "He is the authority (imam) in narrator criticism — his word is final", grade: "Thiqa Thabt" },
    ],
    teachers: ["Sufyan ibn Uyayna", "Wakee'", "Abd al-Razzaq", "Hisham ibn Yusuf"],
    students: ["Al-Bukhari", "Abu Dawud", "Ibn Abi Shaybah"],
    notableFor: "Greatest narrator critic; evaluated 10,000+ transmitters",
  },

  // ─── KNOWN WEAK NARRATORS ────────────────────────────────────────────
  {
    id: "abu-bakr-ibn-abi-maryam",
    name: "Abu Bakr ibn Abi Maryam al-Ghassani",
    nameArabic: "أَبُو بَكْرِ بْنُ أَبِي مَرْيَمَ الْغَسَّانِيُّ",
    nameNormalized: ["أبو بكر بن أبي مريم", "ابن ابي مريم الغساني"],
    kunya: "Abu Bakr",
    generation: "Tabi' al-Tabi'in",
    bornAH: 80,
    diedAH: 156,
    region: "Syria",
    reliability: "Da'if",
    reliabilityArabic: "ضعيف",
    bio: "A Syrian narrator whose reliability was questioned by major hadith critics. His house was robbed and his books were stolen, causing confusion in his memory. After this incident, his narrations became unreliable.",
    weaknessReason: "His house was robbed which caused confusion and mixing in his narrations. Ibn Hajar wrote: 'Da'if, his memory deteriorated after his books were stolen.' Yahya ibn Ma'in declared him da'if. Ahmad ibn Hanbal said his hadiths are munkar.",
    scholarsOpinions: [
      { scholar: "Yahya ibn Ma'in", opinion: "Da'if — not relied upon", grade: "Da'if" },
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "His hadiths are munkar (denounced)", grade: "Da'if" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Da'if — his memory deteriorated after his books were stolen in a burglary", grade: "Da'if" },
      { scholar: "Al-Nasa'i", opinion: "Da'if", grade: "Da'if" },
    ],
    teachers: ["Makhul", "Atiyya ibn Qays", "Khalid ibn Ma'dan"],
    students: ["Baqiyya ibn al-Walid", "Ismail ibn Ayyash", "Marwan ibn Mu'awiya"],
    notableFor: "Example of narrator weakened by memory deterioration after book theft",
  },
  {
    id: "ismail-ibn-ayyash",
    name: "Ismail ibn Ayyash al-Amsi",
    nameArabic: "إِسْمَاعِيلُ بْنُ عَيَّاشٍ الْعَمْسِيُّ",
    nameNormalized: ["إسماعيل بن عياش", "اسماعيل بن عياش"],
    kunya: "Abu Uqba",
    generation: "Tabi' al-Tabi'in",
    bornAH: 100,
    diedAH: 181,
    region: "Syria",
    reliability: "Saduq Yahim",
    reliabilityArabic: "صدوق في روايته عن أهل الشام، ضعيف في روايته عن غيرهم",
    bio: "A Syrian narrator with a nuanced reliability assessment: trustworthy when transmitting from Syrian scholars, but weak when narrating from Hejazi scholars whom he visited infrequently and whose traditions he confused.",
    weaknessReason: "His narrations from Syrian teachers are reliable (saduq). His narrations from non-Syrian teachers (especially Hijazis) are weak because he confused their traditions. This is a case of geographical unreliability — the scholar was reliable in his home region but weak outside it.",
    scholarsOpinions: [
      { scholar: "Yahya ibn Ma'in", opinion: "In his Shami narrations — no problem. In his Hijazi narrations — da'if", grade: "Saduq Yahim" },
      { scholar: "Imam al-Bukhari", opinion: "When he narrates from Syrians — acceptable; from others — confused", grade: "Saduq Yahim" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Saduq in Syrian narrations; da'if in non-Syrian", grade: "Saduq Yahim" },
    ],
    teachers: ["Makhul", "Yahya ibn Sa'id al-Ansari", "Hisham ibn Urwa"],
    students: ["Ibn Ma'in", "Abu Dawud", "Ibn Rajab"],
    notableFor: "Example of geographically conditional reliability",
    transmissionMethod: "Reliable from Syrian chains; unreliable from Hijazi chains",
  },
  {
    id: "musa-ibn-ubayda",
    name: "Musa ibn Ubayda al-Rabadhi",
    nameArabic: "مُوسَى بْنُ عُبَيْدَةَ الرَّبَذِيُّ",
    nameNormalized: ["موسى بن عبيدة", "موسى بن عبيدة الرباذي"],
    kunya: "Abu Abd al-Aziz",
    generation: "Tabi' al-Tabi'in",
    bornAH: 80,
    diedAH: 153,
    region: "Medina",
    reliability: "Da'if",
    reliabilityArabic: "ضعيف",
    bio: "A Medinan narrator generally considered unreliable due to his poor memory and tendency to make errors. Despite being personally pious, his transmission was weak.",
    weaknessReason: "Declared da'if (weak) by the majority of hadith scholars due to poor memory, making frequent errors in narrator names and hadith texts. Ahmad ibn Hanbal declared him munkar al-hadith (his hadiths are denounced). He also narrated from people he never actually met.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "Munkar al-hadith — his hadiths are denounced", grade: "Da'if" },
      { scholar: "Yahya ibn Ma'in", opinion: "Da'if — not used as evidence", grade: "Da'if" },
      { scholar: "Al-Nasa'i", opinion: "Da'if", grade: "Da'if" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Da'if — poor memory, frequent errors", grade: "Da'if" },
    ],
    teachers: ["Nafi'", "Sa'id al-Maqburi", "Muhammad ibn Ka'b al-Qurazi"],
    students: ["Various Iraqi narrators"],
    notableFor: "Example of weakness due to poor memory and frequent errors",
  },

  // ─── COMPANIONS (ADDITIONAL) ─────────────────────────────────────────
  {
    id: "abd-allah-ibn-masud",
    name: "Abdullah ibn Mas'ud",
    nameArabic: "عَبْدُ اللَّهِ بْنُ مَسْعُودٍ",
    nameNormalized: ["عبد الله بن مسعود", "ابن مسعود", "عبد الله بن مسعود الهذلي"],
    kunya: "Abu Abd al-Rahman",
    generation: "Companion",
    bornAH: -32,
    diedAH: 32,
    region: "Mecca / Kufa",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Among the earliest Muslims. Personal servant of the Prophet ﷺ. Known for his mastery of the Quran — the Prophet ﷺ said: 'Whoever wishes to recite the Quran fresh as it was revealed should recite it as Ibn Umm Abd (Ibn Mas'ud) recites it.' Narrated 848 hadiths. Sent by Umar to teach the people of Kufa.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Companion of the highest rank in knowledge and devotion to the Prophet", grade: "Companion" },
    ],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Masruq", "Alqama ibn Qays", "Ibrahim al-Nakha'i", "Aswad ibn Yazid"],
    notableFor: "848 hadiths; personal servant of the Prophet ﷺ; master Quran reciter",
  },
  {
    id: "uthman-ibn-affan",
    name: "Uthman ibn Affan",
    nameArabic: "عُثْمَانُ بْنُ عَفَّانَ",
    nameNormalized: ["عثمان بن عفان", "عثمان", "امير المؤمنين عثمان"],
    kunya: "Abu Amr",
    laqab: "Dhul-Nurayn",
    generation: "Companion",
    bornAH: -47,
    diedAH: 35,
    region: "Mecca / Medina",
    reliability: "Companion",
    reliabilityArabic: "أمير المؤمنين",
    bio: "Third Caliph of Islam. Married two daughters of the Prophet ﷺ — earning the title Dhul-Nurayn (Possessor of Two Lights). Ordered the compilation of the standard Quran mushaf. Narrated 146 hadiths.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Ibn Abbas", "Ibn Umar", "Abu Huraira"],
    notableFor: "Third Caliph; compiled the standard Quran text",
  },
  {
    id: "zayd-ibn-thabit",
    name: "Zayd ibn Thabit",
    nameArabic: "زَيْدُ بْنُ ثَابِتٍ",
    nameNormalized: ["زيد بن ثابت", "زيد بن ثابت الانصاري"],
    kunya: "Abu Sa'id",
    generation: "Companion",
    bornAH: -11,
    diedAH: 45,
    region: "Medina",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Personal scribe of the Prophet ﷺ. Led the compilation of the Quran under Abu Bakr. One of the most learned Companions in jurisprudence and inheritance law. Narrated 92 hadiths.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Sa'id ibn al-Musayyib", "Ibn Abbas", "Kharija ibn Zayd"],
    notableFor: "Scribe of the Prophet ﷺ; led Quran compilation",
  },
  {
    id: "abd-al-rahman-ibn-awf",
    name: "Abd al-Rahman ibn Awf",
    nameArabic: "عَبْدُ الرَّحْمَنِ بْنُ عَوْفٍ",
    nameNormalized: ["عبد الرحمن بن عوف", "ابن عوف"],
    kunya: "Abu Muhammad",
    generation: "Companion",
    bornAH: -42,
    diedAH: 32,
    region: "Mecca / Medina",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل من العشرة المبشرين",
    bio: "One of the Ten Companions promised Paradise. Successful merchant who gave enormous wealth in charity. One of six members of the Shura council to choose the third Caliph. Narrated 65 hadiths.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Ibn Abbas", "Urwa ibn al-Zubayr", "Alqama"],
    notableFor: "One of the Ten given glad tidings of Paradise",
  },
  {
    id: "umm-salama",
    name: "Umm Salama",
    nameArabic: "أُمُّ سَلَمَةَ",
    nameNormalized: ["أم سلمة", "ام سلمة", "هند بنت أبي أمية", "أم سلمة هند"],
    kunya: "Umm Salama",
    generation: "Companion",
    bornAH: -28,
    diedAH: 62,
    region: "Medina",
    reliability: "Companion",
    reliabilityArabic: "أم المؤمنين",
    bio: "Wife of the Prophet ﷺ after the death of her first husband Abu Salama. Known for her wisdom and strong memory. She was among the last of the Mothers of the Believers to survive. Narrated 378 hadiths.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Urwa ibn al-Zubayr", "Hasan al-Basri", "Ibn Abbas"],
    notableFor: "378 hadiths; renowned for wisdom and courage",
  },
  {
    id: "abu-musa-ashari",
    name: "Abu Musa al-Ash'ari",
    nameArabic: "أَبُو مُوسَى الأَشْعَرِيُّ",
    nameNormalized: ["أبو موسى الأشعري", "ابو موسى الاشعري", "عبد الله بن قيس الأشعري"],
    kunya: "Abu Musa",
    generation: "Companion",
    bornAH: -21,
    diedAH: 52,
    region: "Yemen / Kufa / Basra",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Abdullah ibn Qays al-Ash'ari. Governor of Kufa and Basra under Umar and Uthman. Known for his beautiful Quran recitation — the Prophet ﷺ said he was given a flute (mizmar) from the flutes of David. Narrated 360 hadiths.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Abu Wail", "Abu Burda (his son)", "Sa'id ibn Abi Burda"],
    notableFor: "360 hadiths; governor of Kufa and Basra; celebrated reciter",
  },
  {
    id: "hudhayfa-ibn-yaman",
    name: "Hudhayfa ibn al-Yaman",
    nameArabic: "حُذَيْفَةُ بْنُ الْيَمَانِ",
    nameNormalized: ["حذيفة بن اليمان", "حذيفة"],
    kunya: "Abu Abdillah",
    generation: "Companion",
    bornAH: -30,
    diedAH: 36,
    region: "Medina / Kufa",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Known as the Keeper of the Prophet's Secrets (Sahib al-Sirr) — the Prophet ﷺ confided in him the names of the hypocrites. Sent by Umar to Kufa. Narrated 261 hadiths. Famous for hadiths about the trials (fitan) of the end of times.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Masruq", "Abd al-Rahman ibn Abi Layla", "Ribai ibn Hirash"],
    notableFor: "Keeper of the Prophet's secrets; 261 hadiths on fitan",
  },
  {
    id: "abd-allah-ibn-amr",
    name: "Abdullah ibn Amr ibn al-As",
    nameArabic: "عَبْدُ اللَّهِ بْنُ عَمْرِو بْنِ الْعَاصِ",
    nameNormalized: ["عبد الله بن عمرو بن العاص", "عبد الله بن عمرو", "ابن عمرو", "عبد الله بن عمر بن العاص"],
    kunya: "Abu Muhammad",
    generation: "Companion",
    bornAH: -27,
    diedAH: 65,
    region: "Mecca / Egypt",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Son of Amr ibn al-As. Known for his prolific writing of hadith — the Prophet ﷺ permitted him to write, unlike others. He wrote the Sahifa al-Sadiqa, possibly the earliest written hadith collection. Narrated 700 hadiths. Learned Syriac and studied the scriptures.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ", "Abu Huraira", "Ka'b al-Ahbar"],
    students: ["Amr ibn Shu'ayb", "Mujahid", "Ata ibn Abi Rabah"],
    notableFor: "Wrote Sahifa al-Sadiqa; 700 hadiths; permitted to write hadith",
  },
  {
    id: "mughira-ibn-shuba",
    name: "Mughira ibn Shu'ba",
    nameArabic: "الْمُغِيرَةُ بْنُ شُعْبَةَ",
    nameNormalized: ["المغيرة بن شعبة", "مغيرة بن شعبة"],
    kunya: "Abu Abdillah",
    generation: "Companion",
    bornAH: -22,
    diedAH: 50,
    region: "Medina / Kufa / Basra",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Companion known for political acumen, governor of Basra and Kufa under Umar and Muawiya. Narrated 136 hadiths. Known as 'the Genius of the Arabs' for his diplomatic skill.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Masruq", "Abd al-Rahman ibn Abi Layla", "Sha'bi"],
    notableFor: "136 hadiths; governor of Basra and Kufa",
  },
  {
    id: "imran-ibn-husayn",
    name: "Imran ibn Husayn",
    nameArabic: "عِمْرَانُ بْنُ حُصَيْنٍ",
    nameNormalized: ["عمران بن حصين", "عمران بن حصين الخزاعي"],
    kunya: "Abu Nujayd",
    generation: "Companion",
    bornAH: -23,
    diedAH: 52,
    region: "Basra",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Companion who accepted Islam at Khaybar. Governor of Basra. Known for his deep piety — reported to have heard the salutations of angels. Narrated 180 hadiths.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Hasan al-Basri", "Mutarrif ibn Abdillah", "Abu al-Aswad al-Du'ali"],
    notableFor: "180 hadiths; reported to hear angels' salutations",
  },
  {
    id: "bara-ibn-azib",
    name: "al-Bara ibn Azib",
    nameArabic: "الْبَرَاءُ بْنُ عَازِبٍ",
    nameNormalized: ["البراء بن عازب", "براء بن عازب"],
    kunya: "Abu Amara",
    generation: "Companion",
    bornAH: -16,
    diedAH: 72,
    region: "Kufa",
    reliability: "Companion",
    reliabilityArabic: "صحابي جليل",
    bio: "Ansar Companion who participated in battles alongside the Prophet ﷺ. Was too young for Badr but fought in all subsequent battles. One of the later surviving Companions. Narrated 305 hadiths.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ", "Abu Bakr", "Umar"],
    students: ["Abd al-Rahman ibn Abi Layla", "Sha'bi", "Adi ibn Thabit"],
    notableFor: "305 hadiths; fought in battles from Uhud onwards",
  },
  {
    id: "abu-thalaba-khushani",
    name: "Abu Thalaba al-Khushani",
    nameArabic: "أَبُو ثَعْلَبَةَ الْخُشَنِيُّ",
    nameNormalized: ["أبو ثعلبة الخشني", "ابو ثعلبة الخشني"],
    kunya: "Abu Thalaba",
    generation: "Companion",
    bornAH: -20,
    diedAH: 75,
    region: "Syria",
    reliability: "Companion",
    reliabilityArabic: "صحابي",
    bio: "Companion who settled in Syria. Participated in the pledge of Ridwan. Known for transmitting hadiths on hunting and food laws. Narrated about 46 hadiths.",
    scholarsOpinions: [],
    teachers: ["Prophet Muhammad ﷺ"],
    students: ["Abu Idris al-Khawlani", "Kathir ibn Murra"],
    notableFor: "Key transmitter of hadiths on hunting and food permissibility",
  },

  // ─── MAJOR TABI'IN (ADDITIONAL) ──────────────────────────────────────
  {
    id: "salim-ibn-abdillah",
    name: "Salim ibn Abdillah ibn Umar",
    nameArabic: "سَالِمُ بْنُ عَبْدِ اللَّهِ بْنِ عُمَرَ",
    nameNormalized: ["سالم بن عبد الله", "سالم بن عبد الله بن عمر", "سالم بن ابن عمر", "سالم"],
    kunya: "Abu Umar",
    generation: "Tabi'i",
    bornAH: 40,
    diedAH: 106,
    region: "Medina",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "Son of Abdullah ibn Umar. One of the Seven Jurists of Medina. Primary transmitter of his father's knowledge. Appears frequently in Bukhari and Muslim chains via al-Zuhri. Known for his complete adherence to the Sunnah like his father.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Faqih — one of the Seven Jurists of Medina", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa", grade: "Thiqa Thabt" },
    ],
    teachers: ["Abdullah ibn Umar (his father)", "Aisha", "Abu Huraira"],
    students: ["Ibn Shihab al-Zuhri", "Ayubb al-Sakhtiyani", "Yahya ibn Sa'id al-Ansari"],
    notableFor: "Son of Ibn Umar; one of Seven Jurists of Medina",
  },
  {
    id: "ikrima",
    name: "Ikrima (mawla of Ibn Abbas)",
    nameArabic: "عِكْرِمَةُ مَوْلَى ابْنِ عَبَّاسٍ",
    nameNormalized: ["عكرمة", "عكرمة مولى ابن عباس"],
    kunya: "Abu Abdillah",
    generation: "Tabi'i",
    bornAH: 25,
    diedAH: 105,
    region: "Medina / Basra / Khurasan",
    reliability: "Saduq",
    reliabilityArabic: "صدوق",
    bio: "Freed slave (mawla) and student of Ibn Abbas. Prolific narrator and expert in Quran interpretation, transmitting extensively from Ibn Abbas. Some scholars questioned his reliability due to holding certain irregular opinions, but the majority accepted him.",
    weaknessReason: "Some scholars expressed reservations about his opinions, but the majority (including al-Bukhari who relied on him) accepted his narrations. Ibn Hajar said he is 'reliable (thiqa) despite what some said about his opinion.'",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — reliable transmitter from Ibn Abbas despite some controversy about his views", grade: "Thiqa" },
      { scholar: "Imam al-Bukhari", opinion: "Used him extensively in the Sahih — indicating high reliability", grade: "Thiqa" },
      { scholar: "Sa'id ibn al-Musayyib", opinion: "Go, for you are the most knowledgeable person about the Quran's interpretation", grade: "Thiqa" },
    ],
    teachers: ["Abdullah ibn Abbas", "Ali ibn Abi Talib", "Abu Huraira"],
    students: ["Ayyub al-Sakhtiyani", "Qatada", "Abd al-Karim al-Jazri"],
    notableFor: "Greatest transmitter of Ibn Abbas's tafseer",
  },
  {
    id: "said-ibn-jubayr",
    name: "Sa'id ibn Jubayr",
    nameArabic: "سَعِيدُ بْنُ جُبَيْرٍ",
    nameNormalized: ["سعيد بن جبير", "سعيد بن جبير الاسدي"],
    kunya: "Abu Muhammad",
    generation: "Tabi'i",
    bornAH: 45,
    diedAH: 95,
    region: "Kufa / Mecca",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "Student of Ibn Abbas and one of the most reliable Tabi'in in Quran interpretation. Killed by al-Hajjaj ibn Yusuf for siding with Ibn al-Ash'ath's rebellion. His martyrdom was mourned by scholars of his era. Ibn Abbas said: 'Sa'id ibn Jubayr can be counted as a generation by himself.'",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "Thiqa Thabt — his hadiths are among the most reliable of the Tabi'in", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Faqih", grade: "Thiqa Thabt" },
    ],
    teachers: ["Ibn Abbas", "Ibn Umar", "Aisha", "Anas ibn Malik"],
    students: ["Ayyub al-Sakhtiyani", "Amr ibn Dinar", "Ibn Shihab al-Zuhri"],
    notableFor: "Martyred by al-Hajjaj; greatest student of Ibn Abbas",
  },
  {
    id: "mujahid-ibn-jabr",
    name: "Mujahid ibn Jabr",
    nameArabic: "مُجَاهِدُ بْنُ جَبْرٍ",
    nameNormalized: ["مجاهد بن جبر", "مجاهد", "مجاهد المكي"],
    kunya: "Abu al-Hajjaj",
    generation: "Tabi'i",
    bornAH: 21,
    diedAH: 104,
    region: "Mecca",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة إمام في التفسير",
    bio: "Most celebrated student of Ibn Abbas in Quranic exegesis. Read the entire Quran to Ibn Abbas thirty times, asking about the meaning of every verse. His tafseer is the foundation of all later Quran commentary. Also narrated hadith from Abu Huraira and other Companions.",
    scholarsOpinions: [
      { scholar: "Sufyan al-Thawri", opinion: "When Mujahid's tafseer comes to you, it is sufficient for you", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Imam fi al-Tafseer — trusted Imam in Quran exegesis", grade: "Thiqa" },
    ],
    teachers: ["Ibn Abbas", "Abu Huraira", "Ibn Umar", "Aisha"],
    students: ["Sufyan al-Thawri", "Ibn Jurayj", "Layth ibn Abi Sulaym"],
    notableFor: "Foundation of classical tafseer; read Quran to Ibn Abbas 30 times",
  },
  {
    id: "ibrahim-nakhai",
    name: "Ibrahim al-Nakha'i",
    nameArabic: "إِبْرَاهِيمُ النَّخَعِيُّ",
    nameNormalized: ["إبراهيم النخعي", "ابراهيم النخعي", "إبراهيم بن يزيد النخعي", "إبراهيم"],
    kunya: "Abu Imran",
    generation: "Tabi'i",
    bornAH: 46,
    diedAH: 96,
    region: "Kufa",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Chief jurist of Kufa after his mentor Alqama and predecessor to Hammad ibn Abi Sulayman. Nephew of Alqama ibn Qays. Primary transmitter of the legal school of Ibn Mas'ud in Kufa. Known to narrate from companions he never met (mursal narrations).",
    weaknessReason: "Known to transmit mursal narrations — he sometimes narrated from Companions whom he never met. Ibn Hajar noted this; his mursal narrations require verification.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "Thiqa — the most reliable person in Kufa's legal tradition", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Imam — but transmits mursal narrations", grade: "Thiqa" },
    ],
    teachers: ["Alqama ibn Qays", "Aswad ibn Yazid", "Masruq"],
    students: ["Hammad ibn Abi Sulayman", "Mansur ibn al-Mu'tamir", "Mughira ibn Miqsam"],
    notableFor: "Chief Kufan jurist; transmitter of Ibn Mas'ud's legal tradition",
    transmissionMethod: "Transmits some mursal narrations from Companions he never met",
  },
  {
    id: "sha-bi",
    name: "al-Sha'bi (Amir ibn Sharahil)",
    nameArabic: "عَامِرُ بْنُ شَرَاحِيلَ الشَّعْبِيُّ",
    nameNormalized: ["الشعبي", "عامر بن شراحيل الشعبي", "الشعبي عامر"],
    kunya: "Abu Amr",
    generation: "Tabi'i",
    bornAH: 19,
    diedAH: 103,
    region: "Kufa",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "One of the greatest scholars and jurists of the Tabi'in generation. Known for his extraordinary memory, wit, and sharp intellect. He heard from 500 Companions. The Umayyad Caliph Abd al-Malik ibn Marwan sent him on diplomatic missions for his brilliance.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad", opinion: "Thiqa — vast knowledge and reliable transmission", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Imam Mashur — a great and reliable Tabi'i Imam", grade: "Thiqa" },
    ],
    teachers: ["Ali ibn Abi Talib", "Ibn Mas'ud", "Ibn Abbas", "Ibn Umar", "Mughira ibn Shu'ba"],
    students: ["Ibn Shihab al-Zuhri", "Abu Ishaq al-Sabi'i", "Husayn ibn Abd al-Rahman"],
    notableFor: "Heard from 500 Companions; sent on diplomatic missions for his intellect",
  },
  {
    id: "thabit-bunani",
    name: "Thabit al-Bunani",
    nameArabic: "ثَابِتٌ الْبُنَانِيُّ",
    nameNormalized: ["ثابت البناني", "ثابت بن أسلم البناني", "ثابت"],
    kunya: "Abu Muhammad",
    generation: "Tabi'i",
    bornAH: 27,
    diedAH: 127,
    region: "Basra",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "One of the most reliable Basran Tabi'in. Known for his deep piety and constant weeping in worship. Primary transmitter from Anas ibn Malik. Appears frequently in chains from Anas.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Abid — trustworthy and devoted worshipper", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa", grade: "Thiqa Thabt" },
    ],
    teachers: ["Anas ibn Malik", "Ibn Umar", "Abu Huraira"],
    students: ["Hammad ibn Salama", "Hammad ibn Zayd", "Shu'ba ibn al-Hajjaj"],
    notableFor: "Most prolific transmitter from Anas ibn Malik in Basra",
  },
  {
    id: "abu-qilaba",
    name: "Abu Qilaba al-Jarmi",
    nameArabic: "أَبُو قِلاَبَةَ الْجَرْمِيُّ",
    nameNormalized: ["أبو قلابة", "ابو قلابة الجرمي", "عبد الله بن زيد الجرمي"],
    kunya: "Abu Qilaba",
    generation: "Tabi'i",
    bornAH: 33,
    diedAH: 104,
    region: "Basra / Syria",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Reliable Basran Tabi'i who fled to Syria to escape al-Hajjaj ibn Yusuf. Narrated from Anas ibn Malik and other Companions. Known for mursal narrations.",
    weaknessReason: "Known to transmit mursal narrations — some of his narrations from Companions may not be direct hearings.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — transmits mursal narrations", grade: "Thiqa" },
    ],
    teachers: ["Anas ibn Malik", "Malik ibn al-Huwayris", "Abd Allah ibn Amr"],
    students: ["Khalid al-Hadhdha", "Ayyub al-Sakhtiyani", "Abd al-Wahhab al-Thaqafi"],
    notableFor: "Reliable Basran Tabi'i; transmitted from Anas and other Companions",
    transmissionMethod: "Some mursal narrations present",
  },
  {
    id: "abu-salama-ibn-abd-al-rahman",
    name: "Abu Salama ibn Abd al-Rahman",
    nameArabic: "أَبُو سَلَمَةَ بْنُ عَبْدِ الرَّحْمَنِ",
    nameNormalized: ["أبو سلمة بن عبد الرحمن", "ابو سلمة", "أبو سلمة بن عبد الرحمن بن عوف"],
    kunya: "Abu Salama",
    generation: "Tabi'i",
    bornAH: 22,
    diedAH: 94,
    region: "Medina",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Son of Abd al-Rahman ibn Awf (one of the Ten promised Paradise). One of the Seven Jurists of Medina. Primary transmitter from Abu Huraira and Aisha. Appears extensively in chains in Bukhari, Muslim, Abu Dawud, and others.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Mutqin — one of the Seven Jurists of Medina", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Abu Huraira", "Aisha", "Umm Salama", "Ibn Abbas"],
    students: ["Ibn Shihab al-Zuhri", "Yahya ibn Sa'id al-Ansari", "Muhammad ibn Amr"],
    notableFor: "One of Seven Jurists of Medina; primary conduit of Abu Huraira's hadiths",
  },
  {
    id: "yahya-ibn-abi-kathir",
    name: "Yahya ibn Abi Kathir al-Ta'i",
    nameArabic: "يَحْيَى بْنُ أَبِي كَثِيرٍ الطَّائِيُّ",
    nameNormalized: ["يحيى بن أبي كثير", "يحيى بن ابي كثير"],
    kunya: "Abu Nasr",
    generation: "Tabi'i",
    bornAH: 50,
    diedAH: 132,
    region: "Yamama",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة ثبت",
    bio: "Reliable Tabi'i of Yamama known for his precision in hadith. However, he transmits many mursal and mudallas narrations — he is known to use 'an without confirming direct hearing. Ibn Hajar noted he never wrote anything down, relying purely on memory.",
    weaknessReason: "Known for irsal (transmitting mursal hadiths) — he often used 'an for narrations from people he never met. His direct narrations with sami'tu are more reliable.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — but transmits mursal hadiths", grade: "Thiqa" },
      { scholar: "Imam Ahmad", opinion: "Reliable but transmits mursal narrations", grade: "Thiqa" },
    ],
    teachers: ["Anas ibn Malik", "Abu Huraira", "Abu Qilaba"],
    students: ["Hisham al-Dastawa'i", "Ali ibn al-Mubarak", "Mu'awiya ibn Salih"],
    notableFor: "Reliable Yamami narrator; known for mursal transmissions",
    transmissionMethod: "Mursal narrations present; explicit direct hearings more reliable",
  },
  {
    id: "qasim-ibn-muhammad",
    name: "al-Qasim ibn Muhammad ibn Abi Bakr",
    nameArabic: "الْقَاسِمُ بْنُ مُحَمَّدِ بْنِ أَبِي بَكْرٍ",
    nameNormalized: ["القاسم بن محمد بن ابي بكر", "القاسم بن محمد", "القاسم"],
    kunya: "Abu Muhammad",
    generation: "Tabi'i",
    bornAH: 37,
    diedAH: 108,
    region: "Medina",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت فقيه",
    bio: "Grandson of Abu Bakr al-Siddiq and nephew of Aisha. One of the Seven Jurists of Medina. Primary transmitter of Aisha's knowledge alongside Urwa ibn al-Zubayr. A deeply pious man who refused governorship and gifts from caliphs.",
    scholarsOpinions: [
      { scholar: "Imam Malik", opinion: "He was one of the most virtuous and knowledgeable people of his time in Medina", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Faqih — one of the Seven Jurists of Medina", grade: "Thiqa Thabt" },
    ],
    teachers: ["Aisha (his aunt)", "Ibn Abbas", "Ibn Umar"],
    students: ["Nafi' (via chain)", "Ibn Shihab al-Zuhri", "Yahya ibn Sa'id al-Ansari"],
    notableFor: "Grandson of Abu Bakr; one of Seven Jurists; primary transmitter of Aisha",
  },
  {
    id: "abu-ishaq-sabii",
    name: "Abu Ishaq al-Sabi'i",
    nameArabic: "أَبُو إِسْحَاقَ السَّبِيعِيُّ",
    nameNormalized: ["أبو إسحاق السبيعي", "ابو اسحاق السبيعي", "أبو إسحاق", "ابو اسحاق", "عمرو بن عبد الله السبيعي"],
    kunya: "Abu Ishaq",
    generation: "Tabi'i",
    bornAH: 29,
    diedAH: 127,
    region: "Kufa",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Major Kufan Tabi'i and prolific narrator. A student of both Ali ibn Abi Talib and Ibn Mas'ud's students. However, scholars note that his memory declined in old age, and he was also known to practice tadlis.",
    weaknessReason: "His memory deteriorated significantly at the end of his life. Additionally, he practiced tadlis (concealment of hearing). Hadiths transmitted from him in his old age or using 'an require verification.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad", opinion: "Thiqa — but his memory declined at the end", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — mudallis, and his memory deteriorated in old age", grade: "Thiqa" },
    ],
    teachers: ["Ali ibn Abi Talib", "Ibn Mas'ud's students", "Bara ibn Azib"],
    students: ["Sufyan al-Thawri", "Shu'ba ibn al-Hajjaj", "Zuhayr ibn Mu'awiya"],
    notableFor: "Major Kufan narrator; memory declined in old age",
    transmissionMethod: "Practiced tadlis; old-age narrations require caution",
  },
  {
    id: "simak-ibn-harb",
    name: "Simak ibn Harb al-Dhuhli",
    nameArabic: "سِمَاكُ بْنُ حَرْبٍ الذُّهْلِيُّ",
    nameNormalized: ["سماك بن حرب", "سماك"],
    kunya: "Abu al-Mughira",
    generation: "Tabi'i",
    bornAH: 40,
    diedAH: 123,
    region: "Kufa",
    reliability: "Saduq",
    reliabilityArabic: "صدوق",
    bio: "Kufan narrator who heard from Jabir ibn Samura and other Companions. His reliability is graded 'saduq' (truthful but not impeccable) — he is accepted but with less confidence than the highest grade. His narrations from Ikrima in particular were noted to have issues.",
    weaknessReason: "His narrations from Ikrima specifically were said to be confused — he sometimes transmitted them with additions or alterations. Yahya ibn Ma'in graded him as 'saduq' rather than 'thiqa.' His general narrations are accepted but not to the highest standard.",
    scholarsOpinions: [
      { scholar: "Yahya ibn Ma'in", opinion: "Saduq — truthful but not the most precise", grade: "Saduq" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Saduq — his narrations from Ikrima particularly are confused", grade: "Saduq" },
    ],
    teachers: ["Jabir ibn Samura", "Ikrima", "Nu'man ibn Bashir"],
    students: ["Sufyan al-Thawri", "Shu'ba ibn al-Hajjaj", "Abu Awana"],
    notableFor: "Kufan narrator; narrations from Ikrima require scrutiny",
  },
  {
    id: "amr-ibn-dinar",
    name: "Amr ibn Dinar al-Makki",
    nameArabic: "عَمْرُو بْنُ دِينَارٍ الْمَكِّيُّ",
    nameNormalized: ["عمرو بن دينار", "عمرو بن دينار المكي"],
    kunya: "Abu Muhammad",
    generation: "Tabi'i",
    bornAH: 46,
    diedAH: 126,
    region: "Mecca",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "Chief of the Mecca Tabi'in scholars. One of the most reliable narrators. Ibn Hajar said Shu'ba ibn al-Hajjaj preferred him over everyone. Appears extensively in chains of Abu Dawud, Tirmidhi, and Nasai.",
    scholarsOpinions: [
      { scholar: "Shu'ba ibn al-Hajjaj", opinion: "I have not seen anyone more trustworthy than Amr ibn Dinar", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Faqih — highest reliability", grade: "Thiqa Thabt" },
    ],
    teachers: ["Ibn Abbas", "Jabir ibn Abdillah", "Ibn Umar", "Sa'id ibn al-Musayyib"],
    students: ["Sufyan ibn Uyayna", "Shu'ba ibn al-Hajjaj", "Ibn Jurayj", "Hammad ibn Zayd"],
    notableFor: "Chief Meccan Tabi'i; Shu'ba's highest-praised narrator",
  },

  // ─── 3RD GENERATION TRANSMITTERS (ADDITIONAL) ───────────────────────
  {
    id: "ayyub-sakhtiyani",
    name: "Ayyub al-Sakhtiyani",
    nameArabic: "أَيُّوبُ السَّخْتِيَانِيُّ",
    nameNormalized: ["أيوب السختياني", "أيوب بن ابي تميمة السختياني", "ايوب السختياني", "أيوب"],
    kunya: "Abu Bakr",
    generation: "Tabi' al-Tabi'in",
    bornAH: 66,
    diedAH: 131,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حجة",
    bio: "Called by Ibn Uyayna 'the master of the scholars of his time.' One of the most reliable Basran scholars. Imam Malik counted him as one of the most precise scholars he ever met. Appears as a key link in many chains of Bukhari and Muslim.",
    scholarsOpinions: [
      { scholar: "Sufyan ibn Uyayna", opinion: "He was the master (sayyid) of the scholars of his time", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Hujja — the most reliable of his generation in Basra", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa Thiqa", grade: "Thiqa Thabt" },
    ],
    teachers: ["Nafi'", "Sa'id ibn Jubayr", "Ikrima", "Muhammad ibn Sirin", "Qatada"],
    students: ["Hammad ibn Zayd", "Shu'ba ibn al-Hajjaj", "Sufyan al-Thawri", "Malik ibn Anas"],
    notableFor: "Master scholar of Basra; appears in virtually every major collection",
  },
  {
    id: "ibn-jurayj",
    name: "Abd al-Malik ibn Jurayj",
    nameArabic: "عَبْدُ الْمَلِكِ بْنُ جُرَيْجٍ",
    nameNormalized: ["ابن جريج", "عبد الملك بن جريج", "ابن جريج المكي"],
    kunya: "Abu al-Walid",
    generation: "Tabi' al-Tabi'in",
    bornAH: 80,
    diedAH: 150,
    region: "Mecca",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "First person to systematically compile hadith in book form according to many scholars. Chief scholar of Mecca in his generation. However, widely known as a mudallis — he frequently used 'an without specifying he heard directly. Shu'ba said of him: 'If Ibn Jurayj narrates with 'an, consider it wind.'",
    weaknessReason: "Prominent mudallis (Category 3) — one of the most cautioned-against in tadlis. Scholars agree his 'an narrations require explicit confirmation. His hadithana/akhbarana narrations are accepted.",
    scholarsOpinions: [
      { scholar: "Shu'ba ibn al-Hajjaj", opinion: "If Ibn Jurayj narrates with 'an, take it as wind — he is a major mudallis", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Faqih Fadil — but one of the Category 3 mudallisin", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Trustworthy — but his 'an narrations are not reliable", grade: "Thiqa" },
    ],
    teachers: ["Ata ibn Abi Rabah", "Amr ibn Dinar", "Hisham ibn Urwa", "Nafi'"],
    students: ["Sufyan al-Thawri", "Sufyan ibn Uyayna", "Hammad ibn Zayd", "Yahya ibn Sa'id al-Qattan"],
    notableFor: "First systematic compiler; major mudallis — 'an narrations require verification",
    transmissionMethod: "Prominent mudallis; only explicit haddathana narrations fully accepted",
  },
  {
    id: "hammad-ibn-salama",
    name: "Hammad ibn Salama al-Basri",
    nameArabic: "حَمَّادُ بْنُ سَلَمَةَ الْبَصْرِيُّ",
    nameNormalized: ["حماد بن سلمة", "حماد بن سلمة البصري"],
    kunya: "Abu Salama",
    generation: "Tabi' al-Tabi'in",
    bornAH: 91,
    diedAH: 167,
    region: "Basra",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة إمام",
    bio: "Major Basran scholar and the most reliable transmitter from Thabit al-Bunani and Anas ibn Malik's chain. Appears in Sahih Muslim (the only one of this generation to appear directly in Muslim's Sahih chains). His reliability is highest for Basran chains.",
    weaknessReason: "His memory showed some weakness in his very late years. Some narrations from narrators other than Basrans show occasional confusion. However, his narrations from Thabit, Anas, and Basran chains are universally accepted.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — one of the Imams; most reliable from Thabit and Anas", grade: "Thiqa" },
      { scholar: "Imam Ahmad", opinion: "Highly reliable from Basran chain — slight weakness in late narrations only", grade: "Thiqa" },
    ],
    teachers: ["Thabit al-Bunani", "Humaid al-Tawil", "Yahya ibn Sa'id al-Ansari"],
    students: ["Muslim ibn Ibrahim", "Musa ibn Ismail", "Affan ibn Muslim"],
    notableFor: "The most reliable transmitter from Thabit al-Bunani",
  },
  {
    id: "hammad-ibn-zayd",
    name: "Hammad ibn Zayd al-Azdi",
    nameArabic: "حَمَّادُ بْنُ زَيْدٍ الأَزْدِيُّ",
    nameNormalized: ["حماد بن زيد", "حماد بن زيد الأزدي", "حماد بن زيد الجهضمي"],
    kunya: "Abu Ismail",
    generation: "Tabi' al-Tabi'in",
    bornAH: 98,
    diedAH: 179,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حافظ",
    bio: "One of the most reliable Basran scholars of his generation. Known for extraordinary precision and memory. Ibn Hajar said: 'Thiqa Thabt — one of the Imams.' A student of Ayyub al-Sakhtiyani, Ibn Awn, and other Basran giants.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Imam — one of the most reliable scholars", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa Thiqa", grade: "Thiqa Thabt" },
      { scholar: "Imam Ahmad", opinion: "He is one of the Imams — highly reliable", grade: "Thiqa Thabt" },
    ],
    teachers: ["Ayyub al-Sakhtiyani", "Ibn Awn", "Thabit al-Bunani", "Amr ibn Dinar"],
    students: ["Yahya ibn Sa'id al-Qattan", "Abd al-Rahman ibn Mahdi", "Sufyan ibn Uyayna"],
    notableFor: "One of Basra's greatest scholars; precise memory",
  },
  {
    id: "waki-ibn-jarrah",
    name: "Waki' ibn al-Jarrah al-Ruasi",
    nameArabic: "وَكِيعُ بْنُ الْجَرَّاحِ الرُّؤَاسِيُّ",
    nameNormalized: ["وكيع بن الجراح", "وكيع", "وكيع الرواسي"],
    kunya: "Abu Sufyan",
    generation: "Tabi' al-Tabi'in",
    bornAH: 129,
    diedAH: 197,
    region: "Kufa",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حافظ",
    bio: "The most reliable Kufan scholar of his generation. The primary teacher of Imam Ahmad ibn Hanbal. Known for extraordinary memory — he never wrote anything down. Imam Ahmad said: 'I never saw anyone with a better memory or a higher level of taqwa than Waki'.'",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "I never saw anyone with a better memory or more taqwa than Waki'", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz — one of the Imams", grade: "Thiqa Hafiz" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa — the greatest Kufan scholar", grade: "Thiqa Thabt" },
    ],
    teachers: ["Sufyan al-Thawri", "Hisham ibn Urwa", "Al-A'mash", "Mis'ar ibn Kidam"],
    students: ["Imam Ahmad ibn Hanbal", "Yahya ibn Ma'in", "Imam al-Shafi'i", "Ali ibn al-Madini"],
    notableFor: "Ahmad's primary teacher; greatest Kufan Hafiz; never wrote hadith",
  },
  {
    id: "amash",
    name: "Sulayman ibn Mihran al-A'mash",
    nameArabic: "سُلَيْمَانُ بْنُ مِهْرَانَ الأَعْمَشُ",
    nameNormalized: ["الأعمش", "سليمان بن مهران الأعمش", "سليمان الاعمش", "الاعمش"],
    kunya: "Abu Muhammad",
    laqab: "al-A'mash (the Bleary-eyed)",
    generation: "Tabi' al-Tabi'in",
    bornAH: 61,
    diedAH: 148,
    region: "Kufa",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة ثبت",
    bio: "Chief Quranic reciter and hadith scholar of Kufa. Known for extraordinary precision in hadith and Quran recitation despite his poor eyesight. However, he practiced tadlis — he frequently used 'an without confirming direct hearing, particularly from Ibrahim al-Nakha'i.",
    weaknessReason: "One of the most prominent mudallisin (Category 2-3). He frequently transmitted from Ibrahim al-Nakha'i using 'an when he had not heard directly. Scholars like Shu'ba cautioned about his 'an narrations.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz — but Category 2 mudallis, his 'an from Ibrahim are particularly suspect", grade: "Thiqa" },
      { scholar: "Shu'ba ibn al-Hajjaj", opinion: "His 'an narrations — examine whether he actually heard", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa in general; caution in 'an narrations", grade: "Thiqa" },
    ],
    teachers: ["Ibrahim al-Nakha'i", "Zaid ibn Wahb", "Abu Salih al-Samman", "Mujahid"],
    students: ["Sufyan al-Thawri", "Sufyan ibn Uyayna", "Waki' ibn al-Jarrah", "Shu'ba"],
    notableFor: "Chief Kufan Hafiz and reciter; major mudallis",
    transmissionMethod: "Category 2-3 mudallis; 'an narrations require examination",
  },
  {
    id: "abd-al-razzaq",
    name: "Abd al-Razzaq ibn Hammam al-San'ani",
    nameArabic: "عَبْدُ الرَّزَّاقِ بْنُ هَمَّامٍ الصَّنْعَانِيُّ",
    nameNormalized: ["عبد الرزاق", "عبد الرزاق بن همام", "عبد الرزاق الصنعاني"],
    kunya: "Abu Bakr",
    generation: "Tabi' al-Tabi'in",
    bornAH: 126,
    diedAH: 211,
    region: "San'a (Yemen)",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Compiler of the Musannaf Abd al-Razzaq — the largest pre-Bukhari hadith compilation. Scholars from all over the Islamic world traveled to Yemen to study with him. However, his very late-in-life narrations (after his eyesight failed) became confused.",
    weaknessReason: "After going blind in extreme old age, his narrations became confused and mixed. Scholars who visited him before blindness found him reliable; those who came after found problems. Ahmad ibn Hanbal traveled to him while he was still reliable.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "Thiqa — I traveled to him before his blindness and his narrations are reliable", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa — if you took from him before his blindness", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz — with the caveat about his late-life blindness confusion", grade: "Thiqa" },
    ],
    teachers: ["Ma'mar ibn Rashid", "Sufyan al-Thawri", "Ibn Jurayj", "Sufyan ibn Uyayna"],
    students: ["Imam Ahmad ibn Hanbal", "Yahya ibn Ma'in", "Ishaq ibn Rahawayh"],
    notableFor: "Compiled Musannaf Abd al-Razzaq (largest early hadith collection); Yemen's Imam",
  },
  {
    id: "mamar-ibn-rashid",
    name: "Ma'mar ibn Rashid al-Azdi",
    nameArabic: "مَعْمَرُ بْنُ رَاشِدٍ الأَزْدِيُّ",
    nameNormalized: ["معمر بن راشد", "معمر", "معمر الأزدي"],
    kunya: "Abu Urwa",
    generation: "Tabi' al-Tabi'in",
    bornAH: 95,
    diedAH: 154,
    region: "Basra / Yemen",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "One of the most reliable early scholars who traveled to Yemen and became the teacher of Abd al-Razzaq. Primary transmitter from Ibn Shihab al-Zuhri and Hammam ibn Munabbih. However, his narrations in Basra were slightly less reliable than his Yemeni ones.",
    weaknessReason: "His narrations in Basra showed occasional errors compared to his Yemeni narrations. Scholars preferred his Yemen-transmitted hadiths.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Fadil — his Yemeni narrations are more reliable than Basran", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Ibn Shihab al-Zuhri", "Qatada", "Hammam ibn Munabbih", "Ayyub al-Sakhtiyani"],
    students: ["Abd al-Razzaq ibn Hammam", "Hisham ibn Yusuf", "Yahya ibn Abi Kathir"],
    notableFor: "Key transmitter from al-Zuhri; primary teacher of Abd al-Razzaq",
  },
  {
    id: "abd-al-warith",
    name: "Abd al-Warith ibn Sa'id al-Anbari",
    nameArabic: "عَبْدُ الْوَارِثِ بْنُ سَعِيدٍ الْعَنْبَرِيُّ",
    nameNormalized: ["عبد الوارث", "عبد الوارث بن سعيد", "عبد الوارث العنبري"],
    kunya: "Abu Ubayda",
    generation: "Tabi' al-Tabi'in",
    bornAH: 100,
    diedAH: 180,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "One of the most reliable Basran scholars. Appears frequently in chains of Abu Dawud and other collections. Known for his precise transmission from Ayyub al-Sakhtiyani in particular.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Ayyub al-Sakhtiyani", "Humaid al-Tawil", "Muhammad ibn Sirin"],
    students: ["Musaddad", "Shu'ba (his teacher, reversed)", "Ibn al-Mubarak"],
    notableFor: "Reliable Basran narrator; frequent in Abu Dawud's chains",
  },
  {
    id: "abd-al-rahman-ibn-mahdi",
    name: "Abd al-Rahman ibn Mahdi al-Azdi",
    nameArabic: "عَبْدُ الرَّحْمَنِ بْنُ مَهْدِيٍّ الأَزْدِيُّ",
    nameNormalized: ["عبد الرحمن بن مهدي", "ابن مهدي", "عبد الرحمن بن مهدي الازدي"],
    kunya: "Abu Sa'id",
    generation: "4th Generation",
    bornAH: 135,
    diedAH: 198,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت إمام",
    bio: "One of the three supreme Imams of Jarh wa Ta'dil alongside Yahya ibn Sa'id al-Qattan and Ahmad ibn Hanbal. Called the 'Imam of Imams in Hadith.' His assessments of narrators are among the most authoritative.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "There is no one under the sky more knowledgeable in hadith than Abd al-Rahman ibn Mahdi", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Imam fi al-Hadith — one of the supreme authorities", grade: "Thiqa Thabt" },
    ],
    teachers: ["Shu'ba ibn al-Hajjaj", "Sufyan al-Thawri", "Malik ibn Anas", "Hammad ibn Zayd"],
    students: ["Imam Ahmad ibn Hanbal", "Yahya ibn Ma'in", "Imam al-Shafi'i"],
    notableFor: "Supreme Imam in Jarh wa Ta'dil; Ahmad said no one more knowledgeable",
  },
  {
    id: "khalid-hadhdha",
    name: "Khalid al-Hadhdha' al-Azdi",
    nameArabic: "خَالِدٌ الْحَذَّاءُ الأَزْدِيُّ",
    nameNormalized: ["خالد الحذاء", "خالد بن مهران الحذاء", "خالد الحذاء الأزدي"],
    kunya: "Abu al-Manazil",
    generation: "Tabi' al-Tabi'in",
    bornAH: 74,
    diedAH: 141,
    region: "Basra",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Reliable Basran narrator who sat in the market near the cobblers (hence 'al-Hadhdha'). Appears in chains of Bukhari, Muslim, Abu Dawud, and others. Known for reliable transmission from Abu Qilaba and other Tabi'in.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Abu Qilaba", "Anas ibn Malik", "Ibn Sirin"],
    students: ["Shu'ba ibn al-Hajjaj", "Hammad ibn Zayd", "Yazid ibn Ibrahim al-Tustairi"],
    notableFor: "Reliable Basran narrator; appears in chains of all major collections",
  },
  {
    id: "suhayl-ibn-abi-salih",
    name: "Suhayl ibn Abi Salih al-Madani",
    nameArabic: "سُهَيْلُ بْنُ أَبِي صَالِحٍ الْمَدَنِيُّ",
    nameNormalized: ["سهيل بن أبي صالح", "سهيل بن ابي صالح"],
    kunya: "Abu Yazid",
    generation: "Tabi' al-Tabi'in",
    bornAH: 70,
    diedAH: 138,
    region: "Medina",
    reliability: "Saduq",
    reliabilityArabic: "صدوق",
    bio: "Son of Abu Salih al-Samman (the narrator from Abu Huraira). A Medinan narrator, accepted by Muslim and others but not reaching the highest level. Yahya ibn Ma'in called him 'saduq'; some scholars noted occasional confusion.",
    weaknessReason: "Graded 'saduq' (truthful but not at the level of thiqa). Yahya ibn Ma'in said: he is somewhat weak. His chains from his father to Abu Huraira are generally accepted but require corroboration for weak-grade assessment.",
    scholarsOpinions: [
      { scholar: "Yahya ibn Ma'in", opinion: "Saduq — truthful but not at the highest level", grade: "Saduq" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Saduq — reliable enough for Muslim but not Bukhari's standard", grade: "Saduq" },
    ],
    teachers: ["Abu Salih al-Samman (his father)", "Abu Huraira (via father)", "Said ibn al-Musayyib"],
    students: ["Malik ibn Anas", "Sufyan al-Thawri", "Ibn Jurayj"],
    notableFor: "Son of Abu Salih al-Samman; transmitter in Malik's chains",
  },

  // ─── SHEIKHS OF THE COMPILERS (4TH–5TH GENERATION) ──────────────────
  {
    id: "qutayba-ibn-said",
    name: "Qutayba ibn Sa'id al-Thaqafi",
    nameArabic: "قُتَيْبَةُ بْنُ سَعِيدٍ الثَّقَفِيُّ",
    nameNormalized: ["قتيبة بن سعيد", "قتيبة", "قتيبة الثقفي"],
    kunya: "Abu Raja'",
    generation: "4th Generation",
    bornAH: 148,
    diedAH: 240,
    region: "Balkh (Khurasan)",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "One of the most prominent sheikhs of Abu Dawud, Tirmidhi, al-Nasai, and Ibn Majah. He traveled extensively and heard from Malik, Layth, and their peers. He appears as the opening narrator in hundreds of hadith chains across the Sunan books.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — one of the most relied-upon sheikhs of the Sunan compilers", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Malik ibn Anas", "Layth ibn Sa'd", "Hammad ibn Zayd", "Ibn Lahi'a"],
    students: ["Abu Dawud", "Tirmidhi", "al-Nasai", "Ibn Majah", "al-Bukhari", "Muslim"],
    notableFor: "Most frequent opening narrator in the four Sunan collections",
  },
  {
    id: "hannad-ibn-sari",
    name: "Hannad ibn al-Sari al-Darimi",
    nameArabic: "هَنَّادُ بْنُ السَّرِيِّ الدَّارِمِيُّ",
    nameNormalized: ["هناد بن السري", "هناد", "هناد بن سري الدارمي"],
    kunya: "Abu al-Sari",
    generation: "4th Generation",
    bornAH: 152,
    diedAH: 243,
    region: "Kufa",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "One of the major sheikhs of Imam al-Tirmidhi — appears as opening narrator in very many Tirmidhi chains. Known for his extensive transmission from Waki' ibn al-Jarrah and Abu al-Ahwas. Reliable and well-regarded by the critics.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — reliable and consistent", grade: "Thiqa" },
      { scholar: "Abu Hatim al-Razi", opinion: "Saduq", grade: "Saduq" },
    ],
    teachers: ["Waki' ibn al-Jarrah", "Abu al-Ahwas", "Abu Muawiya", "Ibn Uyayna"],
    students: ["Tirmidhi", "Abu Dawud", "al-Nasai", "Ibn Majah"],
    notableFor: "One of Tirmidhi's most frequent opening sheikhs",
  },
  {
    id: "ahmad-ibn-mani",
    name: "Ahmad ibn Mani' al-Baghawi",
    nameArabic: "أَحْمَدُ بْنُ مَنِيعٍ الْبَغَوِيُّ",
    nameNormalized: ["أحمد بن منيع", "احمد بن منيع", "أحمد بن منيع البغوي"],
    kunya: "Abu Ja'far",
    generation: "4th Generation",
    bornAH: 170,
    diedAH: 244,
    region: "Baghdad",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "A Baghdadi sheikh who narrated from Hushyam ibn Bashir, Waki', and other major transmitters. His Musnad is one of the sources drawn upon by al-Tirmidhi. Appears as an opening narrator in Tirmidhi's Sunan.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Hushaym ibn Bashir", "Waki' ibn al-Jarrah", "Sufyan ibn Uyayna"],
    students: ["Tirmidhi", "Ibn Majah", "Baghawi"],
    notableFor: "Opening sheikh in Tirmidhi chains",
  },
  {
    id: "muhammad-ibn-bashar",
    name: "Muhammad ibn Bashar al-Abdi (Bundar)",
    nameArabic: "مُحَمَّدُ بْنُ بَشَّارٍ الْعَبْدِيُّ",
    nameNormalized: ["محمد بن بشار", "بندار", "محمد بن بشار العبدي", "بنذار"],
    kunya: "Abu Bakr",
    laqab: "Bundar",
    generation: "4th Generation",
    bornAH: 167,
    diedAH: 252,
    region: "Basra",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Known by his nickname 'Bundar' (the storer). One of the most prolific sheikhs of the six canonical collections — all six major compilers (Bukhari, Muslim, Abu Dawud, Tirmidhi, Nasai, Ibn Majah) narrate from him. A primary student of Abd al-Rahman ibn Mahdi and Yahya al-Qattan.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — narrated from by all six compilers", grade: "Thiqa" },
      { scholar: "Abu Hatim al-Razi", opinion: "Saduq", grade: "Saduq" },
    ],
    teachers: ["Abd al-Rahman ibn Mahdi", "Yahya ibn Sa'id al-Qattan", "Ghundar", "Waki'"],
    students: ["Bukhari", "Muslim", "Abu Dawud", "Tirmidhi", "Nasai", "Ibn Majah"],
    notableFor: "Narrated from by all six canonical compilers",
  },
  {
    id: "mahmud-ibn-ghaylan",
    name: "Mahmud ibn Ghaylan al-Adawi",
    nameArabic: "مَحْمُودُ بْنُ غَيْلاَنَ الْعَدَوِيُّ",
    nameNormalized: ["محمود بن غيلان", "محمود بن غيلان العدوي"],
    kunya: "Abu Ahmad",
    generation: "4th Generation",
    bornAH: 170,
    diedAH: 239,
    region: "Marv (Khurasan)",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "A sheikh of Tirmidhi and Muslim. Narrated from Waki', Abd al-Razzaq, and Abu Dawud al-Tayalisi. Appears frequently as an opening narrator in Tirmidhi's Sunan.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Waki' ibn al-Jarrah", "Abd al-Razzaq", "Abu Dawud al-Tayalisi"],
    students: ["Tirmidhi", "Muslim", "Abu Dawud"],
    notableFor: "Frequent opening sheikh in Tirmidhi's chains",
  },
  {
    id: "ali-ibn-hujr",
    name: "Ali ibn Hujr al-Sa'di",
    nameArabic: "عَلِيُّ بْنُ حُجْرٍ السَّعْدِيُّ",
    nameNormalized: ["علي بن حجر", "علي بن حجر السعدي"],
    kunya: "Abu al-Hasan",
    generation: "4th Generation",
    bornAH: 154,
    diedAH: 244,
    region: "Marv (Khurasan)",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "One of the most reliable sheikhs of Tirmidhi and one of his most important teachers. Heard from Ismail ibn Ayyash and Sharik. Known for his outstanding memory and religious devotion. Appears in many of Tirmidhi's opening chains.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt Hafiz — one of Tirmidhi's most important sheikhs", grade: "Thiqa Thabt" },
    ],
    teachers: ["Ismail ibn Ayyash", "Sharik ibn Abdillah", "Ibn al-Mubarak", "Sufyan ibn Uyayna"],
    students: ["Tirmidhi", "Muslim", "al-Nasai"],
    notableFor: "One of Tirmidhi's primary and most reliable sheikhs",
  },
  {
    id: "musaddad",
    name: "Musaddad ibn Musarhad al-Asadi",
    nameArabic: "مُسَدَّدُ بْنُ مُسَرْهَدٍ الأَسَدِيُّ",
    nameNormalized: ["مسدد", "مسدد بن مسرهد", "مسدد الاسدي"],
    kunya: "Abu al-Hasan",
    generation: "4th Generation",
    bornAH: 150,
    diedAH: 228,
    region: "Basra",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "One of the primary sheikhs of Abu Dawud and appears very frequently as the opening narrator in Sunan Abu Dawud. A Basran scholar who heard from Yahya al-Qattan, Bishr ibn al-Mufaddal, and others.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — the most frequent opening narrator of Sunan Abu Dawud", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Saduq Imam", grade: "Saduq" },
    ],
    teachers: ["Yahya ibn Sa'id al-Qattan", "Bishr ibn al-Mufaddal", "Abd al-Warith ibn Sa'id"],
    students: ["Abu Dawud al-Sijistani", "Bukhari", "Tirmidhi"],
    notableFor: "Most frequent opening narrator in Sunan Abu Dawud",
  },
  {
    id: "abu-kuraib",
    name: "Muhammad ibn al-Ala' (Abu Kuraib)",
    nameArabic: "مُحَمَّدُ بْنُ الْعَلاَءِ الْهَمْدَانِيُّ",
    nameNormalized: ["أبو كريب", "ابو كريب", "محمد بن العلاء الهمداني", "محمد بن العلاء"],
    kunya: "Abu Kuraib",
    generation: "4th Generation",
    bornAH: 161,
    diedAH: 248,
    region: "Kufa",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "One of the most reliable Kufan sheikhs of the hadith compilers. Heard from Abu Muawiya, Waki', and their peers. Appears as an opening narrator in Muslim, Abu Dawud, Tirmidhi, Nasai, and Ibn Majah.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — narrated from by five of the six canonical compilers", grade: "Thiqa Thabt" },
    ],
    teachers: ["Abu Muawiya Muhammad ibn Khazim", "Waki' ibn al-Jarrah", "Hushaym ibn Bashir"],
    students: ["Muslim", "Abu Dawud", "Tirmidhi", "Nasai", "Ibn Majah"],
    notableFor: "Opening sheikh in five of the six canonical collections",
  },
  {
    id: "abu-muawiya",
    name: "Abu Muawiya Muhammad ibn Khazim al-Darir",
    nameArabic: "أَبُو مُعَاوِيَةَ مُحَمَّدُ بْنُ خَازِمٍ الضَّرِيرُ",
    nameNormalized: ["أبو معاوية", "ابو معاوية", "محمد بن خازم الضرير", "محمد بن خازم"],
    kunya: "Abu Muawiya",
    generation: "Tabi' al-Tabi'in",
    bornAH: 113,
    diedAH: 195,
    region: "Kufa",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "A blind Kufan scholar known as al-Darir (the Blind). The most reliable transmitter from al-A'mash. However, outside of A'mash narrations, his reliability was considered slightly lower. One of the most important links between al-A'mash and the later generation.",
    weaknessReason: "His narrations from narrators other than al-A'mash occasionally show confusion. Scholars unanimously accept his narrations from al-A'mash but are more careful with others.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — most reliable transmitter from al-A'mash; slightly less reliable from others", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa in A'mash narrations; caution in others", grade: "Thiqa" },
    ],
    teachers: ["al-A'mash", "Hisham ibn Urwa", "Yahya ibn Sa'id al-Ansari"],
    students: ["Waki'", "Yahya ibn Ma'in", "Abu Kuraib", "Hannad"],
    notableFor: "Most reliable transmitter from al-A'mash",
  },
  {
    id: "hushaym-ibn-bashir",
    name: "Hushaym ibn Bashir al-Wasiti",
    nameArabic: "هُشَيْمُ بْنُ بَشِيرٍ الْوَاسِطِيُّ",
    nameNormalized: ["هشيم", "هشيم بن بشير", "هشيم الواسطي"],
    kunya: "Abu Muawiya",
    generation: "Tabi' al-Tabi'in",
    bornAH: 104,
    diedAH: 183,
    region: "Wasit",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "A reliable Wasiti scholar who narrated from Abu Bishr, Yahya ibn Abi Kathir, and others. Widely used in the chains of Abu Dawud and other compilers. Known, however, as a Category 2 mudallis.",
    weaknessReason: "Known mudallis (Category 2). He frequently used 'an without specifying direct hearing. Scholars accept his explicit haddathana narrations without reservation; his 'an narrations require verification.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — but Category 2 mudallis; 'an narrations require verification", grade: "Thiqa" },
      { scholar: "Imam Ahmad", opinion: "Reliable, but a mudallis", grade: "Thiqa" },
    ],
    teachers: ["Abu Bishr", "Yahya ibn Abi Kathir", "Mughira ibn Miqsam"],
    students: ["Waki'", "Ahmad ibn Hanbal", "Yahya ibn Ma'in", "Ahmad ibn Mani'"],
    notableFor: "Key Wasiti narrator; Category 2 mudallis",
    transmissionMethod: "Mudallis — 'an narrations need explicit confirmation",
  },
  {
    id: "ubaydillah-ibn-umar",
    name: "Ubaydillah ibn Umar al-Qawriri",
    nameArabic: "عُبَيْدُ اللَّهِ بْنُ عُمَرَ الْقَوَارِيرِيُّ",
    // Deliberately no bare "عبيد الله بن عمر": that form is shared with
    // Ubaydullah ibn Umar al-Umari (d. 147 AH) and must not auto-resolve to the
    // later al-Qawariri (d. 235 AH) in an isnad.
    nameNormalized: ["عبيد الله بن عمر القواريري", "ابن القواريري"],
    kunya: "Abu Said",
    generation: "4th Generation",
    bornAH: 152,
    diedAH: 235,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "One of the major Basran sheikhs of Muslim, Abu Dawud, and al-Nasai. A student of Yahya ibn Sa'id al-Qattan and Bishr ibn al-Mufaddal. Regarded as highly reliable by all critics.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — highly reliable Basran sheikh", grade: "Thiqa Thabt" },
    ],
    teachers: ["Yahya ibn Sa'id al-Qattan", "Bishr ibn al-Mufaddal", "Sufyan ibn Uyayna"],
    students: ["Muslim", "Abu Dawud", "al-Nasai"],
    notableFor: "Reliable Basran sheikh of Muslim and Abu Dawud",
  },
  {
    id: "abu-bakr-ibn-abi-shayba",
    name: "Abu Bakr ibn Abi Shayba",
    nameArabic: "أَبُو بَكْرِ بْنُ أَبِي شَيْبَةَ",
    nameNormalized: ["أبو بكر بن أبي شيبة", "ابو بكر بن ابي شيبة", "عبد الله بن محمد بن أبي شيبة"],
    kunya: "Abu Bakr",
    generation: "4th Generation",
    bornAH: 159,
    diedAH: 235,
    region: "Kufa",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت حافظ",
    bio: "Compiler of the Musannaf Ibn Abi Shayba — one of the largest early hadith compilations. A primary sheikh of Bukhari, Muslim, Abu Dawud, Ibn Majah, and others. Known for extraordinary precision and breadth of hadith knowledge.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Hafiz — Imam in hadith", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thiqa", grade: "Thiqa Thabt" },
    ],
    teachers: ["Waki' ibn al-Jarrah", "Hushaym ibn Bashir", "Abu Muawiya", "Ibn Uyayna"],
    students: ["Bukhari", "Muslim", "Abu Dawud", "Ibn Majah"],
    notableFor: "Compiled Musannaf Ibn Abi Shayba; sheikh of all six compilers",
  },
  {
    id: "uthman-ibn-abi-shayba",
    name: "Uthman ibn Abi Shayba",
    nameArabic: "عُثْمَانُ بْنُ أَبِي شَيْبَةَ",
    nameNormalized: ["عثمان بن أبي شيبة", "عثمان بن ابي شيبة"],
    kunya: "Abu al-Hasan",
    generation: "4th Generation",
    bornAH: 156,
    diedAH: 239,
    region: "Kufa",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "Brother of Abu Bakr ibn Abi Shayba. A reliable Kufan sheikh who appears frequently in Abu Dawud, Ibn Majah, and others. Some scholars noted minor issues in his narrations from certain teachers, but the overall assessment is reliable.",
    weaknessReason: "Some scholars noted occasional mixing in his narrations. Abu Dawud said he had minor issues, but both Abu Dawud and Ibn Majah relied on him extensively.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — reliable, with minor reservations from some scholars", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Waki' ibn al-Jarrah", "Abu Muawiya", "Hushaym"],
    students: ["Abu Dawud", "Ibn Majah", "al-Nasai"],
    notableFor: "Frequent opening sheikh in Abu Dawud and Ibn Majah",
  },
  {
    id: "zuhayr-ibn-harb",
    name: "Zuhayr ibn Harb al-Nasa'i (Abu Khushayna)",
    nameArabic: "زُهَيْرُ بْنُ حَرْبٍ النَّسَائِيُّ",
    nameNormalized: ["زهير بن حرب", "زهير بن حرب النسائي", "ابو خيثمة"],
    kunya: "Abu Khushayna",
    generation: "4th Generation",
    bornAH: 160,
    diedAH: 234,
    region: "Baghdad",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "One of the most reliable sheikhs of Muslim, Abu Dawud, Tirmidhi, and Nasai. Heard from Sufyan ibn Uyayna, Waki', and their peers. Known for extraordinary precision and memory.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — one of the most reliable sheikhs of Imam Muslim", grade: "Thiqa Thabt" },
    ],
    teachers: ["Sufyan ibn Uyayna", "Waki'", "Ibn Uyayna", "Jarir ibn Abd al-Hamid"],
    students: ["Muslim", "Abu Dawud", "Tirmidhi", "Nasai"],
    notableFor: "One of Muslim's most relied-upon sheikhs",
  },
  {
    id: "qa-nabi",
    name: "Abd Allah ibn Maslama al-Qa'nabi",
    nameArabic: "عَبْدُ اللَّهِ بْنُ مَسْلَمَةَ الْقَعْنَبِيُّ",
    nameNormalized: ["القعنبي", "عبد الله بن مسلمة القعنبي", "ابن مسلمة القعنبي"],
    kunya: "Abu Abd al-Rahman",
    generation: "4th Generation",
    bornAH: 135,
    diedAH: 221,
    region: "Medina / Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "The most reliable transmitter of Imam Malik's Muwatta. Imam Ahmad preferred his transmission of Malik over all others. Appears as a primary opening narrator in Sunan Abu Dawud.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "The most reliable person in Malik's narrations", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — most reliable transmitter of Malik's Muwatta", grade: "Thiqa Thabt" },
    ],
    teachers: ["Malik ibn Anas", "Abd al-Aziz ibn Abi Hazm", "Sufyan ibn Uyayna"],
    students: ["Abu Dawud", "Bukhari", "Ibn Ma'in"],
    notableFor: "Most reliable transmitter of Malik's Muwatta",
  },
  {
    id: "musa-ibn-ismail",
    name: "Musa ibn Ismail al-Tabut al-Minqari",
    nameArabic: "مُوسَى بْنُ إِسْمَاعِيلَ التَّبُوذَكِيُّ",
    nameNormalized: ["موسى بن إسماعيل", "موسى بن اسماعيل", "موسى بن اسماعيل التبوذكي"],
    kunya: "Abu Salama",
    generation: "4th Generation",
    bornAH: 150,
    diedAH: 223,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "A Basran sheikh who heard from Hammad ibn Salama, Wuhaib, and Abu Awana. A primary sheikh of Abu Dawud and Bukhari. Known for extraordinary memory — he would recite from memory without books.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — primary sheikh of Bukhari and Abu Dawud", grade: "Thiqa Thabt" },
    ],
    teachers: ["Hammad ibn Salama", "Wuhaib ibn Khalid", "Abu Awana", "Abd al-Warith"],
    students: ["Bukhari", "Abu Dawud", "Musaddad"],
    notableFor: "Primary Basran sheikh of Bukhari and Abu Dawud",
  },
  {
    id: "muhammad-ibn-kathir",
    name: "Muhammad ibn Kathir al-Abdi al-Basri",
    nameArabic: "مُحَمَّدُ بْنُ كَثِيرٍ الْعَبْدِيُّ الْبَصْرِيُّ",
    nameNormalized: ["محمد بن كثير", "محمد بن كثير العبدي"],
    kunya: "Abu Abdillah",
    generation: "4th Generation",
    bornAH: 152,
    diedAH: 223,
    region: "Basra",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "A Basran sheikh who narrated from Sufyan al-Thawri, Shu'ba, and others. Appears in opening positions in Abu Dawud's chains. His transmission from Sufyan al-Thawri is particularly reliable.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — reliable Basran sheikh", grade: "Thiqa" },
    ],
    teachers: ["Sufyan al-Thawri", "Shu'ba ibn al-Hajjaj", "Hammam ibn Yahya"],
    students: ["Abu Dawud", "Bukhari"],
    notableFor: "Reliable transmitter of Sufyan al-Thawri in Abu Dawud's chains",
  },
  {
    id: "nasr-ibn-ali",
    name: "Nasr ibn Ali al-Jahdami",
    nameArabic: "نَصْرُ بْنُ عَلِيٍّ الْجَهْضَمِيُّ",
    nameNormalized: ["نصر بن علي", "نصر بن علي الجهضمي"],
    kunya: "Abu Amr",
    generation: "4th Generation",
    bornAH: 175,
    diedAH: 250,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "A reliable Basran sheikh who heard from Bishr ibn al-Mufaddal, his father Ali ibn Nasr, and others. Appears in Abu Dawud, Tirmidhi, and al-Nasai. Highly regarded by Ibn Hajar.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt", grade: "Thiqa Thabt" },
    ],
    teachers: ["Bishr ibn al-Mufaddal", "Ali ibn Nasr (his father)", "Ibn Abi Adiyy"],
    students: ["Abu Dawud", "Tirmidhi", "al-Nasai"],
    notableFor: "Reliable Basran sheikh in three Sunan collections",
  },
  {
    id: "hafs-ibn-umar",
    name: "Hafs ibn Umar al-Hawdi",
    nameArabic: "حَفْصُ بْنُ عُمَرَ الْحَوْضِيُّ",
    nameNormalized: ["حفص بن عمر", "حفص بن عمر الحوضي"],
    kunya: "Abu Umar",
    generation: "4th Generation",
    bornAH: 151,
    diedAH: 225,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "Primary sheikh of Abu Dawud and Bukhari in Basra. Heard from Shu'ba ibn al-Hajjaj extensively. One of the most reliable transmitters of Shu'ba's narrations.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — most reliable transmitter of Shu'ba", grade: "Thiqa Thabt" },
    ],
    teachers: ["Shu'ba ibn al-Hajjaj", "Hammad ibn Zayd", "Zaida ibn Qudama"],
    students: ["Bukhari", "Abu Dawud", "Nasai"],
    notableFor: "Primary transmitter of Shu'ba's hadith in Abu Dawud",
  },
  {
    id: "yazid-ibn-harun",
    name: "Yazid ibn Harun al-Wasiti",
    nameArabic: "يَزِيدُ بْنُ هَارُونَ الْوَاسِطِيُّ",
    nameNormalized: ["يزيد بن هارون", "يزيد بن هارون الواسطي"],
    kunya: "Abu Khalid",
    generation: "4th Generation",
    bornAH: 118,
    diedAH: 206,
    region: "Wasit",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت متقن",
    bio: "A major scholar and teacher whom Imam Ahmad ibn Hanbal studied under intensively. Known for extraordinary memory despite being blind. Narrated from a vast number of teachers and is a major source for the Musnad of Ahmad.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "Thiqa Thabt Mutqin — one of the great imams", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Mutqin Abid — among the great Imams", grade: "Thiqa Thabt" },
    ],
    teachers: ["Sufyan al-Thawri", "Hushaym ibn Bashir", "Ibn Awn", "Shu'ba"],
    students: ["Imam Ahmad ibn Hanbal", "Yahya ibn Ma'in", "Ali ibn al-Madini"],
    notableFor: "Major teacher of Ahmad ibn Hanbal; known for extraordinary memory despite blindness",
  },
  {
    id: "muhammad-ibn-amr",
    name: "Muhammad ibn Amr al-Ansari",
    nameArabic: "مُحَمَّدُ بْنُ عَمْرٍو الأَنْصَارِيُّ",
    nameNormalized: ["محمد بن عمرو", "محمد بن عمرو الانصاري", "محمد بن عمرو بن علقمة"],
    kunya: "Abu Abd al-Rahman",
    generation: "Tabi' al-Tabi'in",
    bornAH: 95,
    diedAH: 144,
    region: "Medina",
    reliability: "Saduq",
    reliabilityArabic: "صدوق",
    bio: "A Medinan narrator from the generation after the Tabi'in. Heard from Abu Salama ibn Abd al-Rahman, his primary teacher. Transmits extensively in the chains of the Sunan books. Graded saduq — truthful but with some inconsistencies.",
    weaknessReason: "Graded 'saduq' — reliable but with some inconsistencies that prevent the highest grade. Shu'ba had reservations about him; Yahya ibn Sa'id al-Qattan declined to narrate from him. However, the majority accepted him as a second-level reliable narrator.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Saduq — accepted by the majority as a middle-grade reliable narrator", grade: "Saduq" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Abu Salama ibn Abd al-Rahman", "Muhammad ibn Ibrahim al-Taymi"],
    students: ["Sufyan al-Thawri", "Shu'ba ibn al-Hajjaj", "Yazid ibn Harun"],
    notableFor: "Key transmitter from Abu Salama in chains of the Sunan",
  },
  {
    id: "abu-al-zubayr",
    name: "Abu al-Zubayr al-Makki",
    nameArabic: "أَبُو الزُّبَيْرِ الْمَكِّيُّ",
    nameNormalized: ["أبو الزبير", "ابو الزبير المكي", "محمد بن مسلم بن تدرس"],
    kunya: "Abu al-Zubayr",
    generation: "Tabi'i",
    bornAH: 40,
    diedAH: 128,
    region: "Mecca",
    reliability: "Saduq",
    reliabilityArabic: "صدوق",
    bio: "A Meccan Tabi'i who heard from Jabir ibn Abdillah extensively. However, he is known as a mudallis, and Shu'ba caught him once transmitting without direct hearing. His narrations where he specifies 'I heard' (sami'tu) are fully accepted; his 'an narrations require verification.",
    weaknessReason: "Known mudallis — Shu'ba ibn al-Hajjaj caught him in tadlis and declared he never narrated from him after. His 'an narrations from Jabir are particularly scrutinized. The chain 'Malik from Abu al-Zubayr from Jabir' is reliable when Malik specifies hearing.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Saduq — his sami'tu narrations are reliable; his 'an narrations are mudallis", grade: "Saduq" },
      { scholar: "Shu'ba ibn al-Hajjaj", opinion: "I saw him doing tadlis once — I never narrated from him again", grade: "Saduq" },
    ],
    teachers: ["Jabir ibn Abdillah", "Ibn Abbas", "Ibn Umar"],
    students: ["Malik ibn Anas", "Sufyan al-Thawri", "Layth ibn Sa'd"],
    notableFor: "Primary transmitter from Jabir; known mudallis",
    transmissionMethod: "Mudallis — 'an narrations from Jabir require explicit confirmation",
  },

  // ─── KEY NARRATORS FROM USER'S SPECIFIC EXAMPLE ──────────────────────
  {
    id: "ahmad-ibn-azhar",
    name: "Ahmad ibn al-Azhar al-Naysaburi",
    nameArabic: "أَحْمَدُ بْنُ الأَزْهَرِ النَّيْسَابُورِيُّ",
    nameNormalized: ["أحمد بن الأزهر", "احمد بن الازهر", "أحمد بن الأزهر النيسابوري"],
    kunya: "Abu al-Azhar",
    generation: "4th Generation",
    bornAH: 170,
    diedAH: 247,
    region: "Nishapur (Khurasan)",
    reliability: "Saduq",
    reliabilityArabic: "صدوق",
    bio: "A Nishapuri scholar who heard from Abd al-Razzaq and Adam ibn Abi Iyas. He appears as an opening narrator in Ibn Majah's Sunan. Abu Hatim al-Razi said he was saduq; Ibn Hajar confirmed this with a note of occasional slight errors.",
    weaknessReason: "Graded saduq by Abu Hatim and Ibn Hajar — truthful but with occasional inconsistencies. Not elevated to thiqa by the stricter critics.",
    scholarsOpinions: [
      { scholar: "Abu Hatim al-Razi", opinion: "Saduq — truthful narrator", grade: "Saduq" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Saduq — reliable enough for use, with minor reservations", grade: "Saduq" },
    ],
    teachers: ["Abd al-Razzaq ibn Hammam", "Adam ibn Abi Iyas", "Sufyan ibn Uyayna"],
    students: ["Ibn Majah", "various Khurasani scholars"],
    notableFor: "Opening narrator in some Ibn Majah chains; Nishapuri transmitter",
  },
  {
    id: "adam-ibn-abi-iyas",
    name: "Adam ibn Abi Iyas al-Asqalani",
    nameArabic: "آدَمُ بْنُ أَبِي إِيَاسٍ الْعَسْقَلاَنِيُّ",
    nameNormalized: ["آدم بن أبي إياس", "آدم", "ادم بن ابي اياس", "آدم بن أبي إياس العسقلاني"],
    kunya: "Abu al-Hasan",
    generation: "4th Generation",
    bornAH: 132,
    diedAH: 220,
    region: "Ascalon (Palestine)",
    reliability: "Thiqa",
    reliabilityArabic: "ثقة",
    bio: "A Palestinian scholar and one of the primary sheikhs of Imam al-Bukhari. Heard from Shu'ba, Hammad ibn Salama, Isa ibn Maymun, and many others. Known for his piety and precision. Bukhari relied on him heavily in the Sahih.",
    scholarsOpinions: [
      { scholar: "Imam al-Bukhari", opinion: "Relied on him extensively in the Sahih", grade: "Thiqa" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa — primary sheikh of al-Bukhari", grade: "Thiqa" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa", grade: "Thiqa" },
    ],
    teachers: ["Shu'ba ibn al-Hajjaj", "Hammad ibn Salama", "Isa ibn Maymun", "Ibn Abi Dhi'b"],
    students: ["Imam al-Bukhari", "Ahmad ibn al-Azhar", "others"],
    notableFor: "Primary sheikh of al-Bukhari; Palestinian Hafiz",
  },
  {
    id: "isa-ibn-maymun",
    name: "Isa ibn Maymun al-Ansari al-Madani",
    nameArabic: "عِيسَى بْنُ مَيْمُونٍ الأَنْصَارِيُّ الْمَدَنِيُّ",
    nameNormalized: ["عيسى بن ميمون", "عيسى بن ميمون الانصاري", "عيسى بن ميمون المدني"],
    kunya: "Abu Musa",
    generation: "Tabi' al-Tabi'in",
    bornAH: 90,
    diedAH: 162,
    region: "Medina",
    reliability: "Da'if",
    reliabilityArabic: "ضعيف",
    bio: "A Medinan narrator who transmitted from al-Qasim ibn Muhammad from Aisha. He appears in chains of hadiths on marriage (nikah) and other subjects. The majority of critics declared him weak due to poor memory and confusion.",
    weaknessReason: "Declared da'if (weak) by the majority of hadith critics. Yahya ibn Ma'in: 'He is nothing.' Imam al-Bukhari listed him in his weak narrators. Ibn Hajar: 'Da'if.' His narrations from al-Qasim are particularly problematic and cause chains containing him to be graded at most Hasan with supporting evidence.",
    scholarsOpinions: [
      { scholar: "Yahya ibn Ma'in", opinion: "He is nothing (laysa bi-shay') — extremely weak", grade: "Da'if" },
      { scholar: "Imam al-Bukhari", opinion: "Da'if — listed him among weak narrators", grade: "Da'if" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Da'if — his narrations require corroboration", grade: "Da'if" },
      { scholar: "Al-Nasa'i", opinion: "Da'if", grade: "Da'if" },
    ],
    teachers: ["al-Qasim ibn Muhammad ibn Abi Bakr", "Muhammad ibn Ka'b al-Qurazi"],
    students: ["Adam ibn Abi Iyas", "Yahya ibn Abu Unays"],
    notableFor: "Da'if narrator; his presence in a chain is the primary defect in nikah-related hadiths",
  },
  {
    id: "muhammad-ibn-ishaq",
    name: "Muhammad ibn Ishaq ibn Yasar",
    nameArabic: "مُحَمَّدُ بْنُ إِسْحَاقَ بْنِ يَسَارٍ",
    nameNormalized: ["محمد بن إسحاق", "ابن إسحاق", "محمد بن اسحاق"],
    kunya: "Abu Bakr",
    generation: "Tabi' al-Tabi'in",
    bornAH: 85,
    diedAH: 151,
    region: "Medina / Baghdad",
    reliability: "Saduq",
    reliabilityArabic: "صدوق",
    bio: "Author of the earliest biography of the Prophet ﷺ (Sirah). A controversial narrator — while unreservedly accepted by some major scholars, others raised concerns about his tadlis and some of his narrations. Imam Malik reportedly had issues with him. Ahmad ibn Hanbal and others accepted him with the condition he specifies direct hearing.",
    weaknessReason: "Known mudallis — his 'an narrations are considered weak by many scholars. Imam Malik reportedly criticized him harshly. However, Ahmad ibn Hanbal and Yahya ibn Ma'in accepted him conditionally. In legal hadiths (ahkam), he is cautioned against; in biographies (sira) and battles (maghazi), he is the primary authority.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "A Hujja in maghazi and sira; in ahkam, he is below the level of thiqa", grade: "Saduq" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa — there is no issue with him in my view", grade: "Thiqa" },
      { scholar: "Imam Malik", opinion: "He is a dajjal (severe criticism) — he narrated hadiths I do not know", grade: "Da'if" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Saduq Mudallis — acceptable with condition of explicit hearing", grade: "Saduq" },
    ],
    teachers: ["Nafi'", "Ibn Shihab al-Zuhri", "Asim ibn Umar ibn Qatada"],
    students: ["Sufyan al-Thawri", "Hisham ibn Urwa", "Yazid ibn Harun"],
    notableFor: "Authored the earliest Sirah of the Prophet ﷺ; controversial in legal hadith",
    transmissionMethod: "Mudallis — conditional acceptance requiring explicit hearing",
  },
  {
    id: "yahya-ibn-said-qattan",
    name: "Yahya ibn Sa'id al-Qattan",
    nameArabic: "يَحْيَى بْنُ سَعِيدٍ الْقَطَّانُ",
    nameNormalized: ["يحيى بن سعيد القطان", "يحيى القطان", "ابن القطان"],
    kunya: "Abu Sa'id",
    generation: "4th Generation",
    bornAH: 120,
    diedAH: 198,
    region: "Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت إمام الجرح والتعديل",
    bio: "One of the three supreme Imams of Jarh wa Ta'dil. Called 'the touchstone of narrators' — scholars submitted their chains to him for evaluation. Imam Ahmad said: 'I never saw eyes more similar to a coal burning with the fear of Allah than Yahya al-Qattan's.' His students include the greatest hadith scholars of the next generation.",
    scholarsOpinions: [
      { scholar: "Imam Ahmad ibn Hanbal", opinion: "The greatest living Imam — his word in narrator criticism is final", grade: "Thiqa Thabt" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Mutqin Imam fi al-Rijal — supreme authority in narrator assessment", grade: "Thiqa Thabt" },
    ],
    teachers: ["Shu'ba ibn al-Hajjaj", "Sufyan al-Thawri", "Hisham al-Dastawa'i"],
    students: ["Imam Ahmad", "Yahya ibn Ma'in", "Ali ibn al-Madini", "Abd al-Rahman ibn Mahdi"],
    notableFor: "Supreme Imam in Jarh wa Ta'dil; Ahmad's greatest teacher",
  },
  {
    id: "sharik-nakhai",
    name: "Sharik ibn Abdillah al-Nakha'i",
    nameArabic: "شَرِيكُ بْنُ عَبْدِ اللَّهِ النَّخَعِيُّ",
    nameNormalized: ["شريك بن عبد الله النخعي", "شريك", "شريك النخعي"],
    kunya: "Abu Abdillah",
    generation: "Tabi' al-Tabi'in",
    bornAH: 95,
    diedAH: 177,
    region: "Kufa",
    reliability: "Saduq",
    reliabilityArabic: "صدوق",
    bio: "A Kufan scholar who became a judge, which is when his reliability began to slip. His narrations before becoming judge are more reliable than those after, due to the pressures of his position confusing his memory.",
    weaknessReason: "His memory became confused after he was appointed as a judge. He would sometimes narrate the same hadith differently at different times. Yahya ibn Ma'in graded him 'saduq' but noted his confusion. His chains from Abu Ishaq al-Sabi'i in particular show issues.",
    scholarsOpinions: [
      { scholar: "Yahya ibn Ma'in", opinion: "Saduq — but memory deteriorated after becoming judge", grade: "Saduq" },
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Saduq Yahim Kathiran — makes frequent errors", grade: "Saduq Yahim" },
    ],
    teachers: ["Abu Ishaq al-Sabi'i", "al-A'mash", "Mansur ibn al-Mu'tamir"],
    students: ["Waki'", "Yahya ibn Ma'in", "Ahmad ibn Hanbal"],
    notableFor: "Kufan judge; saduq with memory issues after judicial appointment",
  },
  {
    id: "abu-awana",
    name: "Abu Awana al-Waddah ibn Abdillah al-Yashkuri",
    nameArabic: "أَبُو عَوَانَةَ الْوَضَّاحُ بْنُ عَبْدِ اللَّهِ",
    nameNormalized: ["أبو عوانة", "ابو عوانة", "الوضاح بن عبد الله", "وضاح بن عبد الله اليشكري"],
    kunya: "Abu Awana",
    generation: "Tabi' al-Tabi'in",
    bornAH: 100,
    diedAH: 176,
    region: "Wasit / Basra",
    reliability: "Thiqa Thabt",
    reliabilityArabic: "ثقة ثبت",
    bio: "One of the most reliable Wasiti/Basran scholars. A primary student of Qatada, Mansur ibn al-Mu'tamir, and Abu Bishr. Known for extraordinary precision in hadith transmission. Appears as a reliable link in chains of Abu Dawud and Muslim.",
    scholarsOpinions: [
      { scholar: "Ibn Hajar al-Asqalani", opinion: "Thiqa Thabt — reliable in all his chains", grade: "Thiqa Thabt" },
      { scholar: "Yahya ibn Ma'in", opinion: "Thiqa Thabt", grade: "Thiqa Thabt" },
    ],
    teachers: ["Qatada", "Mansur ibn al-Mu'tamir", "Abu Bishr Jafar ibn Iyas", "Simak ibn Harb"],
    students: ["Musaddad", "Musa ibn Ismail", "Abu Dawud al-Tayalisi"],
    notableFor: "One of the most precise Basran narrators in Abu Dawud's chains",
  },
];

// Index for fast lookup
const NAME_INDEX = new Map<string, NarratorEntry>();
const ENGLISH_INDEX = new Map<string, NarratorEntry>();
const ID_INDEX = new Map<string, NarratorEntry>();

const ARABIC_HONORIFICS = [
  "رضي الله عنه",
  "رضي الله عنها",
  "رضي الله عنهم",
  "رضى الله عنه",
  "رحمه الله",
  "رحمها الله",
  "رحمهم الله",
  "عليه السلام",
  "عليها السلام",
  "صلى الله عليه وسلم",
  "حفظه الله",
  "غفر الله له",
];

const ENGLISH_HONORIFICS = [
  "may allah be pleased with him",
  "may allah be pleased with her",
  "may allah be pleased with them",
  "may allah have mercy on him",
  "may allah have mercy on her",
  "rahimahullah",
  "rahimahu allah",
  "hafizahullah",
  "sallallahu alayhi wa sallam",
  "alayhi as-salam",
  "peace be upon him",
];

/**
 * One normaliser for every name comparison.
 *
 * It removes honorifics such as `(ra)`, `رضي الله عنه` and
 * `may Allah be pleased with him`, folds Arabic letters, and standardises
 * transliteration particles (`b.` → `ibn`, `al-` → `al`). This is what lets
 * `Abu Hurairah (ra)`, `Abu Huraira` and `أبو هريرة` share one ID.
 */
export function normalizeNarratorName(value: string): string {
  if (!value) return "";
  let text = value.normalize("NFKD").toLowerCase();
  // Parenthetical honorifics and notes: "(ra)", "(may Allah be pleased...)".
  text = text.replace(/\([^)]*\)/g, " ");
  for (const phrase of ENGLISH_HONORIFICS) text = text.split(phrase).join(" ");
  for (const phrase of ARABIC_HONORIFICS) text = text.split(phrase).join(" ");
  // Standalone English abbreviations.
  text = text.replace(/\b(?:ra|r\.a|r\.a\.|saw|as|a\.s)\b\.?/g, " ");
  // Transliteration particles.
  text = text.replace(/\bb\.\s*/g, " ibn ");
  text = text.replace(/\bal[-'\s]+/g, "al ");
  text = text.replace(/\b(?:bin|ibn)\b/g, "ibn");
  // Arabic diacritics, tatweel and Quranic marks.
  text = text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "");
  // Fold Arabic letters.
  text = text
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ة/g, "ه");
  // The same person appears as أبي/أبو/أبا depending on the case ending. Fold
  // all three to one particle before indexing or looking a name up; without
  // this, "أبي هريرة" never reached the row indexed as "أبو هريرة".
  text = text.replace(/(^|\s)(?:ابي|ابا)(?=\s|$)/g, "$1ابو");
  text = text.replace(/\b(?:abi|aba)\b/g, "abu");
  // The Prophet's salawat symbol is an honorific, not part of a name.
  text = text.replace(/ﷺ/g, " ");
  // Keep letters, Arabic letters, digits and spaces.
  text = text.replace(/[^\p{L}\p{N}\s]/gu, " ");
  text = text.replace(/\s+/g, " ").trim();
  return text;
}

/**
 * Transliteration variants. English spellings of the same narrator drift
 * (`Hurayra`/`Huraira`, `Hurairah`/`Huraira`), and a trailing `h` often marks
 * ta marbuta. Both spellings must resolve to one ID, so this generates the
 * shapes that are indexed and the shapes that are looked up.
 */
function englishVariants(name: string): string[] {
  const base = name.trim().toLowerCase();
  const seeds = new Set<string>([base, base.replace(/y/g, "i")]);
  const variants = new Set<string>();
  for (const seed of seeds) {
    variants.add(seed);
    variants.add(seed.replace(/\b(\w{3,})h\b/g, "$1"));
  }
  variants.add(base.replace(/\babu\b/g, "abu").replace(/\babi\b/g, "abu"));
  return [...variants];
}

// Task K: attach the hand-checked tier/role/honorific metadata to every
// curated entry. Entries without metadata keep their existing fields.
for (const narrator of NARRATOR_DB) {
  const meta = PEOPLE_META[narrator.id];
  if (!meta) continue;
  narrator.tier = meta.tier;
  narrator.roles = meta.roles;
  narrator.honorific = meta.honorific;
  narrator.groups = meta.groups;
}

function indexEntry(entry: NarratorEntry) {
  ID_INDEX.set(entry.id, entry);
  const aliases = new Set<string>([
    entry.name,
    entry.kunya ?? "",
    entry.laqab ?? "",
    entry.nameArabic,
    ...entry.nameNormalized,
  ]);
  for (const alias of aliases) {
    const normalized = normalizeNarratorName(alias);
    if (!normalized) continue;
    NAME_INDEX.set(normalized, entry);
    if (/[a-z]/.test(normalized)) {
      for (const variant of englishVariants(normalized)) ENGLISH_INDEX.set(variant, entry);
    }
  }
}

for (const narrator of NARRATOR_DB) indexEntry(narrator);

// Task K: the Messenger ﷺ is indexed for chain parsing (so `النبي` resolves to
// his entity) but is deliberately not part of NARRATOR_DB, so he never appears
// in narrator lists, filters, grade fields or counts.
indexEntry(PROPHET);

// Arabic name particles that must NOT count toward meaningful word matches
const ARABIC_PARTICLES = new Set([
  "بن", "بنت", "ابن", "ابنة", "أبو", "أبي", "أبا", "أم", "عن", "من",
  "بن", "عبد", "الله", "بن", "ال", "و", "في", "عن", "ibn", "bint", "abu",
  "abi", "al", "of", "the", "bin",
]);

function meaningfulWords(words: string[]): string[] {
  return words.filter((w) => w.length >= 3 && !ARABIC_PARTICLES.has(w));
}

function uniqueByFirstName(normalized: string): NarratorEntry | undefined {
  const first = normalized.split(" ")[0];
  if (!first || first.length < 4) return undefined;
  const candidates = new Set<NarratorEntry>();
  for (const [alias, entry] of NAME_INDEX) {
    if (alias.split(" ")[0] === first) candidates.add(entry);
  }
  return candidates.size === 1 ? [...candidates][0] : undefined;
}

export function findNarratorByName(name: string): NarratorEntry | undefined {
  const normalized = normalizeNarratorName(name);
  if (!normalized) return undefined;

  // 1. Exact normalised match (Arabic or English, alias table included). Look
  //    up the transliteration variants too, so `Abu Hurairah (ra)` and
  //    `Abu Hurayra` reach the same row as `Abu Huraira`.
  let exact: NarratorEntry | undefined;
  for (const variant of englishVariants(normalized)) {
    exact = NAME_INDEX.get(variant) ?? ENGLISH_INDEX.get(variant);
    if (exact) return exact;
  }

  // 2. A single-token first name with a unique owner ("Aisha" → Aisha bint Abi
  //    Bakr). A multi-token name with a nasab must not collapse to its first
  //    word: "عبيد الله بن عمر" is not al-Qawariri merely because his given name
  //    is unique in the curated set.
  const first = normalized.split(/\s+/).length === 1 ? uniqueByFirstName(normalized) : undefined;
  if (first) return first;

  // 3. Normalised name is fully contained in the extracted text (key ⊆ extracted)
  //    Only allow keys that are long enough to be specific (≥ 10 chars, ≥ 2 meaningful words)
  const strippedWords = normalized.split(/\s+/);
  const strippedMeaningful = new Set(meaningfulWords(strippedWords));

  let bestMatch: NarratorEntry | undefined;
  let bestScore = 0;

  for (const [key, narrator] of NAME_INDEX) {
    // Skip very short keys — too generic
    if (key.length < 8) continue;

    const keyWords = key.split(/\s+/);
    const keyMeaningful = meaningfulWords(keyWords);

    // Must have at least 1 meaningful word in the key
    if (keyMeaningful.length < 1) continue;

    // A key that collapses to one meaningful word ("محمد بن عبد الله",
    // "رسول الله") must only match as a name prefix. Otherwise any chain name
    // containing "محمد" resolved to the Prophet and was silently dropped —
    // "أحمد بن محمد بن موسى" became the Messenger ﷺ, and "ثوبان مولى رسول
    // الله" was deduplicated against him.
    if (keyMeaningful.length === 1 && !normalized.startsWith(`${key} `)) continue;

    // Count meaningful key words that appear in the extracted name
    const matchCount = keyMeaningful.filter((w) => strippedMeaningful.has(w)).length;

    // Require ALL meaningful key words to match (precision over recall)
    if (matchCount === keyMeaningful.length && matchCount >= 1) {
      const score = keyMeaningful.length;
      if (score > bestScore) {
        bestScore = score;
        bestMatch = narrator;
      }
    }
  }

  return bestMatch;
}

export function findNarratorById(id: string): NarratorEntry | undefined {
  return ID_INDEX.get(id);
}

/**
 * Candidate profiles for an ambiguous chain name. Matching is deliberately
 * broad (first token, contained words, Arabic particle forms) because this is a
 * picker, not an automatic resolution. The caller adds contextual reasons.
 */
export function findNarratorCandidates(name: string, limit = 6): NarratorEntry[] {
  const normalized = normalizeNarratorName(name);
  if (!normalized) return [];
  const words = normalized.split(/\s+/).filter(Boolean);
  const first = words[0] ?? "";
  const seen = new Set<string>();
  const scored: Array<{ entry: NarratorEntry; score: number }> = [];

  for (const entry of NARRATOR_DB) {
    if (seen.has(entry.id)) continue;
    const aliases = [entry.name, entry.kunya ?? "", entry.laqab ?? "", entry.nameArabic, ...entry.nameNormalized]
      .map(normalizeNarratorName)
      .filter(Boolean);
    let score = 0;
    for (const alias of aliases) {
      if (alias === normalized) score = Math.max(score, 100);
      else if (alias.startsWith(normalized) || normalized.startsWith(alias)) score = Math.max(score, 60);
      else {
        const aliasWords = new Set(alias.split(/\s+/));
        const shared = words.filter((word) => word.length >= 3 && aliasWords.has(word)).length;
        if (first && alias.split(/\s+/)[0] === first) score = Math.max(score, 40 + shared);
        else if (shared >= 2) score = Math.max(score, 20 + shared);
      }
    }
    if (score > 0) {
      seen.add(entry.id);
      scored.push({ entry, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || (a.entry.diedAH ?? 9999) - (b.entry.diedAH ?? 9999))
    .slice(0, limit)
    .map((item) => item.entry);
}

/** Stable ID for a chain name that has no biography yet. */
export function narratorStubId(name: string): string {
  return `stub-${Buffer.from(name, "utf8").toString("base64url")}`;
}

/** Minimal profile built from chain data; clearly labelled as a stub. */
export function stubNarrator(name: string): NarratorEntry {
  const arabic = /[\u0600-\u06FF]/.test(name);
  return {
    id: narratorStubId(name),
    name,
    nameArabic: arabic ? name : "",
    nameNormalized: [name],
    generation: "Unknown",
    region: "Unknown",
    reliability: "Unknown",
    reliabilityArabic: "",
    bio: "No biography yet. This profile is built from chain data only. A sourced biography will appear here after the rijāl corpus is imported and reviewed.",
    scholarsOpinions: [],
    teachers: [],
    students: [],
    isStub: true,
  };
}

/** Diacritic-only removal kept for the chain parser's positional logic. */
export function stripTashkeel(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/\s+/g, " ")
    .trim();
}
