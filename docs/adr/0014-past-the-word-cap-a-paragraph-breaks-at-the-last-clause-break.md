# Past the word cap, a paragraph breaks at the last clause break

A paragraph used to end only at the first sentence end after 130 words (ADR-0007). Some tracks have
no sentence punctuation, including YouTube auto tracks in Greek and older English ones, and on them
the paragraph never ended. A two-hour Greek video came out as one paragraph of 16,894 words (#27).
Others lose their punctuation partway through. Of the 55 paragraphs of 260 words or more in the
transcripts on hand, none has a sentence end after word 130 except the one that closes it.

**A paragraph may hold at most 260 words, twice the minimum.** A sentence end after word 130 still
breaks it there. If none comes by word 260, it breaks after the last clause break between words 130
and 260. If there is none, it breaks after word 260 itself. A clause break is a word ending in a
comma `,`, a colon `:`, a Greek ano teleia (`·`, U+0387, or the middle dot U+00B7 that keyboards
type for it), or a Greek question mark `;`, optionally followed by one closing quote or bracket.

- **The cap applies in every layout.** Prose, each dialog turn and each meeting turn are split by
  the same rule, and a paragraph still never spans two turns.
- **`;` remains a sentence end in the meeting layout only** (ADR-0010). In prose and dialog it is a
  clause break, so it can only cut a paragraph that is already past the cap. An English semicolon
  therefore never re-paragraphs a punctuated English track.
- **No warning is raised** when a paragraph breaks at a clause break or at the cap. Nothing in it
  needs the reader's attention.

## Considered options

- **Detect an unpunctuated track and cut it into chunks of N words.** Rejected: "unpunctuated" is
  hard to define (a Greek track's only dots are thousands separators such as `300.000`), and a
  track that loses punctuation partway through would still run on.
- **A hard cut at the cap, ignoring clause breaks.** Rejected in favour of cutting at a clause
  break, which reads better. On a track with no punctuation at all, the hard cut is still what
  happens.
- **`;` as a sentence end on every track.** Rejected for the reason ADR-0010 gives: it would
  re-paragraph English tracks.

## Consequences

- A paragraph shorter than 260 words is split exactly as before. A longer one, all run-ons so far,
  is split into paragraphs of 130 to 260 words, except that the last paragraph of a turn can be
  shorter.
- A cut at a clause break or at the cap can fall mid-sentence, so the next paragraph may open in
  lowercase.
- Existing transcripts change only when they are fetched again.
