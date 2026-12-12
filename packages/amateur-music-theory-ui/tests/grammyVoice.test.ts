import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { letterPositionExamples } from '../src/lesson12LetterPositions';

// Test the actual selector without loading the controller's Vite-only SVG assets.
const source = await readFile(new URL('../src/grammyVoice.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const moduleSource = outputText.replace('@mlt/talking-avatar', new URL('../../talking-avatar/src/voices.ts', import.meta.url).href);
const { createGrammyVoiceSelection, isGrammyVoice, prepareGrammySpeech } = await import(`data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`);
const voice = (name: string, lang = 'en-CA') => ({ name, lang, voiceURI: name, localService: true, default: false }) as SpeechSynthesisVoice;

test('Grammy uses the unstressed article in placement prompts and explanations', () => {
  assert.equal(prepareGrammySpeech('Place a D on the grid.'), 'Place uh D on the grid.');
  assert.equal(prepareGrammySpeech('A minor third has a distance of three pitches. A tritone has a distance of six.'),
    'Uh minor third has uh distance of three pitches. Uh tritone has uh distance of six.');
  assert.equal(prepareGrammySpeech('A scale, put simply, is a group of notes.'),
    'Uh scale, put simply, is uh group of notes.');
  assert.equal(prepareGrammySpeech('A minor 2nd away, place a pitch. A note is already on the grid.'),
    'Uh minor 2nd away, place uh pitch. Uh note is already on the grid.');
});

test('Grammy uses the long A for pitch names, including accidentals and octaves', () => {
  assert.equal(prepareGrammySpeech('A, B, F, and G are on spaces. A through G. A flat. A 4. A to C. A minor seventh chord.'),
    'ay, B, F, and G are on spaces. ay through G. ay flat. ay 4. ay to C. ay minor seventh chord.');
  assert.equal(prepareGrammySpeech('Place a note above A to create an interval.'),
    'Place uh note above ay to create an interval.');
  assert.equal(prepareGrammySpeech('The pitch directly beneath A can be called A flat. B flat or A sharp. A♭4. A#3. A4.'),
    'The pitch directly beneath ay can be called ay flat. B flat or ay sharp. ay flat 4. ay sharp 3. ay 4.');
  assert.equal(prepareGrammySpeech('A♭ is a pitch.'), 'ay flat is uh pitch.');
});

test('the 1.2.1.c.4 utterance uses the pronunciation cue for A', () => {
  const example = letterPositionExamples.find(item => item.id === 'space-A3');
  assert.ok(example);
  assert.equal(prepareGrammySpeech(example.spokenText), 'On spaces are ay,');
});

test('Grammy cues the short vowel in octave and octaves', () => {
  assert.equal(prepareGrammySpeech('This C repeats the first note, one octave higher.'),
    'This C repeats the first note, one ock-tiv higher.');
  assert.equal(prepareGrammySpeech('Octave numbers distinguish pitches in different OCTAVES.'),
    'ock-tiv numbers distinguish pitches in different ock-tivs.');
});

test('Grammy prefers a male English voice over an exact-locale female voice', () => {
  const selection = createGrammyVoiceSelection();
  const david = voice('Microsoft David - English (United States)', 'en-US');
  assert.equal(selection.select([voice('Microsoft Linda'), david]), david);
  assert.equal(isGrammyVoice(voice('Google UK English Female', 'en-GB')), false);
  assert.equal(isGrammyVoice(voice('Google UK English Male', 'en-GB')), true);
  assert.equal(isGrammyVoice(voice('Microsoft Mark', 'de-DE')), false);
});

test('Grammy keeps the selected voice across reordered or expanded lists', () => {
  const selection = createGrammyVoiceSelection();
  const richard = voice('Microsoft Richard');
  const david = voice('Microsoft David', 'en-US');
  assert.equal(selection.select([voice('Microsoft Linda'), richard, david]), richard);
  assert.equal(selection.select([david, richard, voice('Microsoft Linda')]), richard);
  assert.equal(selection.isReady([voice('Microsoft Linda')]), false);
});

test('a temporary fallback does not pin a female voice when male voices arrive later', () => {
  const selection = createGrammyVoiceSelection();
  const linda = voice('Microsoft Linda');
  const richard = voice('Microsoft Richard');
  assert.equal(selection.isReady([linda]), false);
  assert.equal(selection.select([linda]), linda);
  assert.equal(selection.select([linda, richard]), richard);
  assert.equal(selection.select([]), undefined);
});
