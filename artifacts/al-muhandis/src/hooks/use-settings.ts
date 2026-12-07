import { useState, useCallback } from "react";

export interface AppSettings {
  arabicFontSize: number;
  translationFontSize: number;
  showTransliteration: boolean;
  showWordByWord: boolean;
  reciterId: string;
  playbackSpeed: number;
  translationId: string;
  autoAdvance: boolean;
  mushafFont: "amiri" | "scheherazade" | "noto-naskh";
  tajweedColoring: boolean;
  autoScroll: boolean;
  autoScrollSpeed: number;
  showMushafTranslation: boolean;
  showMushafTransliteration: boolean;
  showCalendar: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  arabicFontSize: 30,
  translationFontSize: 15,
  showTransliteration: true,
  showWordByWord: true,
  reciterId: "mishary-rashid",
  playbackSpeed: 1,
  translationId: "english-noor",
  autoAdvance: true,
  mushafFont: "amiri",
  tajweedColoring: false,
  autoScroll: false,
  autoScrollSpeed: 2,
  showMushafTranslation: true,
  showMushafTransliteration: false,
  showCalendar: true,
};

const STORAGE_KEY = "al-muhandis-settings";

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(s: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {}
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);

  const updateSetting = useCallback(<K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      saveSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    saveSettings(DEFAULT_SETTINGS);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  return { settings, updateSetting, resetSettings };
}

export const TRANSLATIONS = [
  { id: "english-noor", name: "English Translation — Noor International Center", language: "English", author: "Noor International Center (QuranEnc, v1.1.2)" },
  { id: "amharic-sadiq", name: "Amharic Translation — Muhammad Sadiq", language: "Amharic", author: "Muhammad Sadiq (QuranEnc, v1.1.2)" },
];
