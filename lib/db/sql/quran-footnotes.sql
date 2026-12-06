-- QuranEnc footnotes for the English Saheeh translation.
--
-- The translation text carries inline markers like "[2]"; the matching note
-- text lives in this column as newline-separated "[2] ..." lines. The reader
-- renders the markers as superscripts and opens the note in a panel, so no raw
-- "[n]" is shown to the reader.

ALTER TABLE ayahs ADD COLUMN IF NOT EXISTS footnotes text NOT NULL DEFAULT '';
