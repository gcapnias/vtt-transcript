import test from 'node:test';
import assert from 'node:assert/strict';

import { toParagraphs } from '../src/clean.js';
import { renderMeetingTranscript } from '../src/transcript.js';
import { body, render, track } from './inline-track.js';
import { meetingTrack } from './meeting-track.js';

/** n made-up words `w1 … wn`; `marks` maps a 1-based position to a suffix. */
const words = (n, marks = {}) =>
  Array.from({ length: n }, (_u, i) => `w${i + 1}${marks[i + 1] ?? ''}`);
const sizes = (paragraphs) => paragraphs.map((p) => p.split(' ').length);

// ADR-0014: a paragraph is at most 260 words.

test('a 600-word stream with no punctuation breaks after words 260 and 520', () => {
  assert.deepEqual(sizes(toParagraphs(words(600))), [260, 260, 80]);
});

test('a sentence end between words 130 and 260 breaks as before', () => {
  assert.deepEqual(sizes(toParagraphs(words(400, { 200: '.', 150: ',' }))), [200, 200]);
});

test('with no sentence end, the break falls after the last clause break from word 130', () => {
  assert.deepEqual(sizes(toParagraphs(words(300, { 150: ',', 240: ',' }))), [240, 60]);
});

test('a clause break before word 130 alone does not count', () => {
  assert.deepEqual(sizes(toParagraphs(words(300, { 100: ',' }))), [260, 40]);
});

test('a clause break at word 130 counts, and words after it start the next paragraph', () => {
  const [first, second] = toParagraphs(words(300, { 130: ':' }));
  assert.equal(first.split(' ').length, 130);
  assert.ok(second.startsWith('w131 '));
});

for (const mark of [',', ':', '\u0387', '\u00b7', ';']) {
  test(`a word ending in ${JSON.stringify(mark)} is a clause break, even before a closing quote or bracket`, () => {
    for (const suffix of [mark, `${mark}"`, `${mark})`]) {
      assert.deepEqual(sizes(toParagraphs(words(300, { 200: suffix }))), [200, 100], suffix);
    }
  });
}

test('a mark inside a word is not a clause break', () => {
  const stream = words(300);
  stream[199] = '1,000';
  stream[149] = '2:00';
  assert.deepEqual(sizes(toParagraphs(stream)), [260, 40]);
});

test('on a video, ; after word 130 does not break a paragraph shorter than 260 words', () => {
  assert.deepEqual(sizes(toParagraphs(words(200, { 150: ';' }))), [200]);
});

test('a sentence end that a custom pattern allows still breaks at word 130 onward', () => {
  assert.deepEqual(sizes(toParagraphs(words(300, { 150: ';' }), /[.!?;]$/)), [150, 150]);
});

test('paragraphs rejoin to the input, every one at most 260 and all but the last at least 130', () => {
  const marks = { 140: ',', 270: ':', 300: '.', 410: ';', 700: ',', 705: '.' };
  for (const n of [1, 129, 130, 259, 260, 261, 520, 1000, 1500]) {
    const input = words(n, marks);
    const paragraphs = toParagraphs(input);
    assert.deepEqual(paragraphs.join(' ').split(' '), input, `n=${n}`);
    const counts = sizes(paragraphs);
    assert.ok(counts.every((c) => c <= 260), `n=${n}`);
    assert.ok(counts.slice(0, -1).every((c) => c >= 130), `n=${n}`);
  }
});

test('an empty stream has no paragraphs', () => {
  assert.deepEqual(toParagraphs([]), []);
});

// The cap holds inside each turn, in every layout.

const paragraphsOf = (contents) => body(contents).trimEnd().split('\n\n');

test('a long unpunctuated dialog turn is capped, and only its first paragraph is dashed', () => {
  const turns = Array.from({ length: 10 }, (_u, k) => `- Turn ${k} short.`);
  turns[0] = `- ${words(600).join(' ')}`;
  const paragraphs = paragraphsOf(render(track(turns)).contents);

  assert.match(paragraphs[0], /^— /);
  assert.deepEqual(sizes(paragraphs.slice(0, 3).map((p) => p.replace(/^— /, ''))), [260, 260, 80]);
  assert.doesNotMatch(paragraphs[1], /^— /);
  assert.match(paragraphs[3], /^— Turn 1 short\.$/);
});

test('a long unpunctuated meeting turn is capped, named or not', () => {
  for (const speaker of ['Ana Lopez', undefined]) {
    const trackText = meetingTrack([{ id: '1-0', start: 1, end: 9, speaker, text: words(600).join(' ') }]);
    const contents = renderMeetingTranscript({
      trackText,
      fileName: 'Weekly sync.vtt',
      modifiedAt: new Date('2026-09-15T12:00:00'),
      transcribedAt: new Date('2026-09-16T14:03:05.123Z'),
    }).contents;
    const counts = body(contents)
      .trimEnd()
      .split('\n\n')
      .map((p) => p.split(' ').filter((w) => /^w\d+$/.test(w)).length);
    assert.deepEqual(counts, [260, 260, 80], String(speaker));
  }
});

test('on a named meeting turn ; still breaks a paragraph, on an unnamed one it only marks a clause', () => {
  const text = words(200, { 150: ';' }).join(' ');
  const countsFor = (speaker) => {
    const contents = renderMeetingTranscript({
      trackText: meetingTrack([{ id: '1-0', start: 1, end: 9, speaker, text }]),
      fileName: 'Weekly sync.vtt',
      modifiedAt: new Date('2026-09-15T12:00:00'),
      transcribedAt: new Date('2026-09-16T14:03:05.123Z'),
    }).contents;
    return body(contents).trimEnd().split('\n\n').length;
  };
  assert.equal(countsFor('Ana Lopez'), 2);
  assert.equal(countsFor(undefined), 1);
});
