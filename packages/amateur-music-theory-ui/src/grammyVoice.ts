import { findVoiceByURI, pickPreferredVoice } from '@mlt/talking-avatar';

// In lesson scripts, capital A denotes the pitch unless it opens an article phrase.
const sentenceOpeningArticle = /(^|[.!?]\s+)A(?=\s+(?:(?:scale|group|note|pitch|interval|distance)\b|(?:(?:major|minor|perfect) (?:second|third|fourth|fifth|sixth|seventh|2nd|3rd|[4-7]th)|tritone|unison) (?:has|is|leaves|above|below|away)\b))/g;
const pitchA = /\bA(?:([♭♯#]|b\b|b(?=\d))(?:\s*(\d+))?|(\d+)|\b)/g;

export function prepareGrammySpeech(text: string): string {
  return text
    .replace(/\ba(?=\s)/g, 'uh')
    .replace(sentenceOpeningArticle, '$1Uh')
    .replace(pitchA, (_, accidental: string | undefined, accidentalOctave: string | undefined, octave: string | undefined) =>
      ['ayy', accidental ? (accidental === '♭' || accidental === 'b' ? 'flat' : 'sharp') : '', accidentalOctave ?? octave]
        .filter(Boolean).join(' '))
    .replace(/\boctave(s?)\b/gi, (_, plural: string) => `ock-tiv${plural.toLowerCase()}`);
}

// Web Speech has no gender field. Match known English Windows voice names or
// an explicit "male" label (e.g. Google UK English Male); never match "female".
const masculineVoiceName = /\b(?:richard|david|mark|george|male)\b/i;
export function isGrammyVoice(voice: SpeechSynthesisVoice): boolean {
  return /^en(?:-|$)/i.test(voice.lang) && masculineVoiceName.test(voice.name);
}

/** Keep one voice across narration calls and avatar remounts in this session. */
export function createGrammyVoiceSelection() {
  let selectedURI: string | undefined;
  let fallbackURI: string | undefined;
  return {
    isReady(voices: SpeechSynthesisVoice[]): boolean {
      return Boolean(selectedURI && findVoiceByURI(voices, selectedURI)) || voices.some(isGrammyVoice)
        || Boolean(fallbackURI && findVoiceByURI(voices, fallbackURI));
    },
    select(voices: SpeechSynthesisVoice[], lang = 'en-CA'): SpeechSynthesisVoice | undefined {
      const selected = selectedURI ? findVoiceByURI(voices, selectedURI) : undefined;
      if (selected) return selected;
      const masculine = voices.filter(isGrammyVoice);
      const fallback = fallbackURI ? findVoiceByURI(voices, fallbackURI) : undefined;
      const voice = masculine.length
        ? pickPreferredVoice(masculine, lang)
        : fallback ?? pickPreferredVoice(voices.filter(v => /^en(?:-|$)/i.test(v.lang)), lang);
      // Only pin a matching voice. A temporary fallback can improve when the
      // expected voices finish loading, rather than pinning a female default.
      if (voice && isGrammyVoice(voice)) selectedURI = voice.voiceURI;
      else if (voice) fallbackURI = voice.voiceURI;
      return voice;
    },
  };
}
