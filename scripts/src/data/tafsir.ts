// Curated tafsir entries keyed by surah:ayah so they survive a full Quran
// re-import (ayah row IDs change; the Quran reference does not).

export interface CuratedTafsir {
  surah: number;
  ayah: number;
  source: string;
  scholar: string;
  text: string;
}

export const CURATED_TAFSIR: CuratedTafsir[] = [
  {
    surah: 1,
    ayah: 1,
    source: "ibn-kathir",
    scholar: "Ibn Kathir",
    text: "The Bismillah is the opening key to every significant matter. 'Al-Rahman' (Most Gracious) refers to the vastness of Allah's mercy encompassing all creation — believer and disbeliever alike — in this world. 'Al-Rahim' (Most Merciful) refers to His special mercy reserved specifically for the believers in the Hereafter. Ibn Kathir explains that beginning with Allah's name sanctifies every action and invokes His blessing upon it.",
  },
  {
    surah: 1,
    ayah: 5,
    source: "ibn-kathir",
    scholar: "Ibn Kathir",
    text: "This is the central verse of Al-Fatihah and indeed of the entire Quran. The transition from the third person ('Lord of the worlds') to the second person ('You we worship') indicates the believer's direct, intimate relationship with Allah in prayer. 'Ibadah' (worship) encompasses all acts done in obedience to and for Allah. 'Isti'anah' (seeking help) acknowledges complete dependence on Allah. Al-Fatihah is called Umm al-Quran (Mother of the Quran) because it contains all its themes: theology, worship, guidance, and the three categories of people.",
  },
  {
    surah: 2,
    ayah: 255,
    source: "ibn-kathir",
    scholar: "Ibn Kathir",
    text: "Ayat al-Kursi is the greatest verse in the Quran, as confirmed by the Prophet ﷺ himself (Sahih Muslim). It contains ten divine attributes: (1) La ilaha illa Hu — absolute monotheism, (2) Al-Hayy — the Ever-Living with perfect life, (3) Al-Qayyum — the Self-Subsisting Sustainer of all creation, (4) Neither drowsiness nor sleep affects Him, (5) Absolute ownership of heavens and earth, (6) None intercedes except by His explicit permission, (7) His knowledge encompasses all — past, present, future, (8) His created beings cannot grasp any of His knowledge except what He chooses to reveal, (9) His Kursi (footstool of His knowledge, or the actual footstool) extends over both heavens and earth, (10) Preserving the entire creation does not burden or fatigue Him. Reciting Ayat al-Kursi after every obligatory prayer is among the greatest acts of worship.",
  },
  {
    surah: 2,
    ayah: 256,
    source: "ibn-kathir",
    scholar: "Ibn Kathir",
    text: "La ikraha fi d-din — There is no compulsion in religion. This verse was revealed to address the Ansar who had Jewish children and wished to force them into Islam. Allah declared that compulsion in matters of faith is invalid. True iman (faith) must come from the heart's conviction, not external force. The verse continues by affirming that truth (rushd) has been clearly distinguished from falsehood (ghayy) through clear proofs, making compulsion unnecessary — the evidence for Islam is overwhelming for those who reflect.",
  },
  {
    surah: 1,
    ayah: 1,
    source: "al-tabari",
    scholar: "Imam al-Tabari",
    text: "Imam al-Tabari states in his Jami al-Bayan that 'Bismillah' serves as an invocation of blessing before undertaking any matter. The three divine names — Allah, Al-Rahman, Al-Rahim — represent a progression: 'Allah' is the proper name of the Divine Essence; 'Al-Rahman' describes the attribute of mercy in this world that is broad and general; 'Al-Rahim' is specific and intensive mercy for the believers in the Hereafter.",
  },
  {
    surah: 112,
    ayah: 1,
    source: "ibn-kathir",
    scholar: "Ibn Kathir",
    text: "Al-Ikhlas was revealed in response to the polytheists and People of the Book who asked the Prophet ﷺ to describe his Lord's lineage. This surah is equal in reward to one-third of the Quran because the Quran covers three main subjects: divine stories, legal rulings, and the Names and Attributes of Allah — and this surah covers the last category entirely. The word 'Ahad' (uniquely one) is stronger than 'Wahid' in denoting absolute uniqueness — He is One in His Essence, Attributes, and Actions, without any partner, equal, comparable, or opposite entity.",
  },
  {
    surah: 97,
    ayah: 3,
    source: "ibn-kathir",
    scholar: "Ibn Kathir",
    text: "Laylat al-Qadr (Night of Power/Decree) is better than a thousand months — that is, 83 years and 4 months of worship. It falls in the last ten nights of Ramadan, most likely on one of the odd-numbered nights (21st, 23rd, 25th, 27th, or 29th), with scholars giving particular weight to the 27th night. On this blessed night, the angels and Ruh (Jibreel) descend with every matter decreed for the coming year. It is a night of peace and safety from all evil until the break of dawn.",
  },
  {
    surah: 103,
    ayah: 3,
    source: "ibn-kathir",
    scholar: "Ibn Kathir",
    text: "Imam al-Shafi'i said: 'If people were to reflect deeply on Surah Al-Asr, it would be sufficient for them.' The exception after 'Indeed mankind is in loss' defines the four pillars of salvation: (1) Iman — correct belief in Allah, His angels, books, messengers, the Last Day, and divine decree; (2) Righteous deeds — all actions commanded by Allah; (3) Mutual counsel toward truth (haqq) — calling to monotheism, opposing falsehood; and (4) Mutual counsel toward patience (sabr) — steadfastness in obedience, away from sin, and under trials.",
  },
];
