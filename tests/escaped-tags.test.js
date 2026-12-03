import test from 'node:test';
import assert from 'node:assert/strict';

import { cleanTrack } from '../src/clean.js';
import { renderMeetingTranscript } from '../src/transcript.js';
import { body, render, track } from './inline-track.js';
import { meetingTrack } from './meeting-track.js';

// #28: a track that writes its formatting tags escaped (`&lt;b&gt;`) has them
// decoded into real tags after stripping, so they must be removed afterwards.

/** The one paragraph a track of `lines` cleans to, as prose. */
const proseOf = (lines, options) =>
  cleanTrack(track(lines, options), { layout: 'prose' }).turns[0].join('\n\n');

test('escaped bold around a cue is removed', () => {
  assert.equal(proseOf(['&lt;b&gt;from sunny South Africa.&lt;/b&gt;']), 'from sunny South Africa.');
});

test('italics, underline, upper case and class annotations are removed too', () => {
  const lines = [
    '&lt;i&gt;one&lt;/i&gt; &lt;u&gt;two&lt;/u&gt; &lt;B&gt;three&lt;/B&gt;',
    '&lt;b.loud&gt;four&lt;/b&gt; &lt;i.foo.bar&gt;five&lt;/i&gt;',
  ];
  assert.equal(proseOf(lines), 'one two three four five');
});

test('removing a tag leaves no doubled or stray whitespace', () => {
  assert.equal(
    proseOf(['with this&lt;/b&gt; &lt;b&gt;issue, of course']),
    'with this issue, of course',
  );
});

test('other decoded angle brackets are left as they were', () => {
  assert.equal(proseOf(['x &lt;y&gt; z']), 'x <y> z');
  assert.equal(proseOf(['a &lt; b']), 'a < b');
  assert.equal(proseOf(['&gt;&gt; quoted']), '>> quoted');
  assert.equal(proseOf(['&lt;c&gt;kept&lt;/c&gt; &lt;bold&gt; &lt;br&gt;']), '<c>kept</c> <bold> <br>');
});

test('a track wrapped in escaped bold renders with no <b> or </b>', () => {
  const cues = Array.from({ length: 6 }, (_u, i) => `&lt;b&gt;cue ${i} text here.&lt;/b&gt;`);
  const text = body(render(track(cues)).contents);
  assert.doesNotMatch(text, /<\/?b>/);
  assert.match(text, /^cue 0 text here\. cue 1 text here\./);
});

test('a stop before a removed closer is a sentence end, so the paragraph breaks there', () => {
  const words = Array.from({ length: 400 }, (_u, i) => `w${i + 1}`);
  words[149] = 'well.&lt;/b&gt;';
  const text = `&lt;b&gt;${words.join(' ')}&lt;/b&gt;`;
  const [first, second] = body(render(track([text])).contents).trimEnd().split('\n\n');
  assert.equal(first.split(' ').length, 150);
  assert.ok(first.endsWith(' well.'));
  assert.ok(second.startsWith('w151 '));
});

test('a manual dash marker inside escaped bold still starts a turn', () => {
  const { turns } = cleanTrack(track(['&lt;b&gt;- Hello&lt;/b&gt;', '- There.']), {
    layout: 'dialog',
  });
  assert.equal(turns.length, 2);
  assert.equal(turns[0][0], 'Hello');
});

test('an auto >> marker inside escaped bold is still recognised', () => {
  const { turns } = cleanTrack(
    track(['Intro words.', '&lt;b&gt;&gt;&gt; Hello&lt;/b&gt;', '&gt;&gt; There.'], { auto: true }),
    { layout: 'dialog' },
  );
  assert.equal(turns.length, 3);
  assert.equal(turns[1][0], 'Hello');
});

test('a sound event wrapped in escaped bold is still removed as an artifact', () => {
  assert.equal(
    proseOf(['Before words.', '&lt;b&gt;[Music]&lt;/b&gt;', 'After words.'], { auto: true }),
    'Before words. After words.',
  );
});

test('meeting text with escaped formatting tags is cleaned the same way', () => {
  const trackText = meetingTrack([
    { id: '1-0', start: 1, end: 5, speaker: 'Ana Lopez', text: '&lt;b&gt;Hello there.&lt;/b&gt; &lt;i&gt;x &lt;y&gt; z&lt;/i&gt;' },
  ]);
  const { contents } = renderMeetingTranscript({
    trackText,
    fileName: 'Weekly sync.vtt',
    modifiedAt: new Date('2026-09-15T12:00:00'),
    transcribedAt: new Date('2026-09-16T14:03:05.123Z'),
  });
  assert.match(body(contents), /Hello there\. x <y> z/);
  assert.doesNotMatch(body(contents), /<\/?[bi]>/);
});

test('a meeting speaker name is left alone, whatever it spells', () => {
  const trackText = meetingTrack([
    { id: '1-0', start: 1, end: 5, speaker: 'Ana &lt;b&gt; Lopez', text: 'Hello there.' },
  ]);
  const { contents } = renderMeetingTranscript({
    trackText,
    fileName: 'Weekly sync.vtt',
    modifiedAt: new Date('2026-09-15T12:00:00'),
    transcribedAt: new Date('2026-09-16T14:03:05.123Z'),
  });
  assert.match(body(contents), /Ana <b> Lopez/);
});
