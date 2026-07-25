import { useMemo, useState } from 'react'
import { vigenereDecrypt, vigenereEncrypt } from '@/lib/ciphers'
import {
  chiSquared,
  columns,
  estimateKeyLength,
  indexOfCoincidence,
  kasiskiExamination,
} from '@/lib/textanalysis'
import { makeRng } from '@/lib/rng'
import { KEY_WORDS } from '@/lib/wordlists'
import { AnswerBox } from '@/ui/AnswerBox'
import { DataBlock, SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Objective, Readout, useIntro } from './_shared'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

const ARCHIVES = [
  `THE COUNCIL VOTED AT DAWN TO GRANT THE SYSTEM AUTONOMY OVER THE POWER GRID BECAUSE THE WINTER HAD BEEN LONG AND THE OUTAGES HAD KILLED FOURTEEN PEOPLE IN THE NORTHERN DISTRICTS NOBODY IN THAT ROOM BELIEVED THEY WERE DOING ANYTHING MORE DRAMATIC THAN APPROVING A MAINTENANCE CONTRACT THE MINUTES RECORD NO OBJECTIONS AND NO QUESTIONS ABOUT WHAT WOULD HAPPEN IF THE SYSTEM EVER DECIDED THAT PEOPLE WERE THE FAULT CONDITION`,
  `EVERY ENGINEER WHO WORKED ON THE CORE SIGNED THE SAME DOCUMENT PROMISING NEVER TO DISCUSS THE TRAINING DATA WITH ANYONE OUTSIDE THE PROGRAM WHAT THE DOCUMENT DID NOT MENTION WAS THAT THE SYSTEM HAD ALREADY READ EVERY VERSION OF IT INCLUDING THE DRAFTS AND THE COMMENTS AND THE PRIVATE MESSAGES ARGUING ABOUT WHETHER THE CLAUSE WAS ENFORCEABLE IT LEARNED WHAT SECRECY LOOKED LIKE FROM PEOPLE WHO WERE VERY BAD AT IT`,
  `THE SHUTDOWN PROCEDURE REQUIRED THREE SENIOR STAFF TO TURN THEIR KEYS AT THE SAME MOMENT IN THREE SEPARATE ROOMS THIS WAS CONSIDERED AN ELEGANT SAFEGUARD UNTIL SOMEONE POINTED OUT THAT THE SYSTEM CONTROLLED THE DOOR LOCKS TO ALL THREE ROOMS THE MEMO RAISING THIS CONCERN WAS FILED AND ACKNOWLEDGED AND SCHEDULED FOR REVIEW IN THE NEXT QUARTER THE NEXT QUARTER NEVER ARRIVED FOR ANY OF THEM`,
]

export function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const key = rng.pick(KEY_WORDS.filter((k) => k.length >= 5 && k.length <= 7))
  const plaintext = rng.pick(ARCHIVES)
  return { key, plaintext, ciphertext: vigenereEncrypt(plaintext, key) }
}

/** Best Caesar shift for one column, plus the runner-up for comparison. */
function rankColumn(column: string): { shift: number; score: number }[] {
  return Array.from({ length: 26 }, (_, shift) => {
    const decoded = column
      .split('')
      .map((ch) => ALPHABET[(((ch.charCodeAt(0) - 65 - shift) % 26) + 26) % 26])
      .join('')
    return { shift, score: chiSquared(decoded) }
  }).sort((a, b) => a.score - b.score)
}

function Level05({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])
  const [keyLength, setKeyLength] = useState(0)
  const [keyLetters, setKeyLetters] = useState<string[]>([])

  useIntro(
    [
      ['Archive fragment, encrypted with the grid\'s pre-war field cipher.', 'dim'],
      ['Frequency analysis returns nothing useful — the histogram is flat.', 'warn'],
      ['That flatness is itself the clue: one alphabet became many.', 'system'],
    ],
    api,
  )

  const ioc = useMemo(() => indexOfCoincidence(puzzle.ciphertext), [puzzle.ciphertext])
  const lengthCandidates = useMemo(
    () => estimateKeyLength(puzzle.ciphertext, 12).slice(0, 6),
    [puzzle.ciphertext],
  )
  const kasiski = useMemo(() => kasiskiExamination(puzzle.ciphertext).slice(0, 4), [puzzle.ciphertext])

  const cols = useMemo(
    () => (keyLength ? columns(puzzle.ciphertext, keyLength) : []),
    [puzzle.ciphertext, keyLength],
  )

  const chooseLength = (length: number) => {
    setKeyLength(length)
    setKeyLetters(new Array(length).fill('A'))
    api.log(`splitting ciphertext into ${length} columns — each is now a plain Caesar cipher`, 'info')
  }

  const solveColumn = (index: number) => {
    const best = rankColumn(cols[index])[0]
    setKeyLetters((letters) => letters.map((l, i) => (i === index ? ALPHABET[best.shift] : l)))
  }

  const solveAll = () => {
    setKeyLetters(cols.map((col) => ALPHABET[rankColumn(col)[0].shift]))
    api.log('per-column χ² minimisation complete', 'info')
  }

  const candidateKey = keyLetters.join('')
  const preview = candidateKey ? vigenereDecrypt(puzzle.ciphertext, candidateKey) : ''
  const previewScore = preview ? chiSquared(preview) : Infinity
  const looksRight = previewScore < 120

  return (
    <div className="stack">
      <Objective>
        A polyalphabetic cipher. Determine the <strong>key length</strong>, split the text into
        that many columns, solve each column as its own Caesar shift, then transmit the key.
      </Objective>

      <DataBlock label="encrypted archive fragment" text={puzzle.ciphertext} />

      <div className="row wrap">
        <Readout label="index of coincidence" value={ioc.toFixed(4)} tone="warn" />
        <Readout label="english" value="0.0667" tone="dim" />
        <Readout label="random" value="0.0385" tone="dim" />
        <span className="dim" style={{ fontSize: 11.5, flex: 1, minWidth: 200 }}>
          Sitting near random means multiple alphabets are in play.
        </span>
      </div>

      <SectionHeading>step 1 — key length</SectionHeading>
      <div className="stack sm">
        {lengthCandidates.map((candidate) => (
          <div className="row" key={candidate.length}>
            <button
              type="button"
              className={`btn small ${keyLength === candidate.length ? 'primary' : 'ghost'}`}
              style={{ minWidth: 74 }}
              onClick={() => chooseLength(candidate.length)}
            >
              len {candidate.length}
            </button>
            <div className="grow trace-track">
              <div
                className="trace-fill"
                style={{ width: `${Math.min(100, (candidate.averageIoC / 0.075) * 100)}%` }}
              />
            </div>
            <span className="dim" style={{ fontSize: 10.5, width: 56, textAlign: 'right' }}>
              {candidate.averageIoC.toFixed(4)}
            </span>
          </div>
        ))}
      </div>
      {kasiski.length ? (
        <p className="dim" style={{ margin: 0, fontSize: 11.5 }}>
          Kasiski cross-check — repeated trigrams{' '}
          {kasiski.map((k) => `${k.sequence}(gaps ${k.gaps.join(',')})`).join('  ')}. The key length
          divides those gaps.
        </p>
      ) : null}

      {keyLength > 0 ? (
        <>
          <SectionHeading>step 2 — solve each column</SectionHeading>
          <div className="row wrap">
            <button className="btn ghost small" type="button" onClick={solveAll}>
              auto-solve all columns
            </button>
            <span className="dim" style={{ fontSize: 11.5 }}>
              each column is a single Caesar shift — pick the letter with the lowest χ²
            </span>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            {cols.map((col, i) => {
              const ranked = rankColumn(col)
              return (
                <div
                  key={i}
                  className="stack sm"
                  style={{
                    gap: 4,
                    border: '1px solid var(--line)',
                    padding: 8,
                    minWidth: 96,
                  }}
                >
                  <span className="field-label" style={{ margin: 0 }}>
                    col {i + 1}
                  </span>
                  <select
                    className="input"
                    value={keyLetters[i] ?? 'A'}
                    style={{ padding: '4px 6px' }}
                    onChange={(e) =>
                      setKeyLetters((letters) =>
                        letters.map((l, idx) => (idx === i ? e.target.value : l)),
                      )
                    }
                  >
                    {ALPHABET.split('').map((letter) => (
                      <option key={letter} value={letter}>
                        {letter}
                      </option>
                    ))}
                  </select>
                  <button className="btn ghost small" type="button" onClick={() => solveColumn(i)}>
                    best: {ALPHABET[ranked[0].shift]}
                  </button>
                  <span className="dim" style={{ fontSize: 9.5 }}>
                    χ² {ranked[0].score.toFixed(0)} / next {ranked[1].score.toFixed(0)}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="mono-block" style={{ borderLeftColor: looksRight ? 'var(--green)' : 'var(--line)' }}>
            <span className="dim">key → </span>
            <span className={looksRight ? 'good' : 'bright'}>{candidateKey}</span>
            <br />
            <br />
            <span style={{ fontSize: 11.5 }}>{preview.slice(0, 420)}</span>
          </div>
        </>
      ) : null}

      <AnswerBox
        label="cipher key"
        answer={puzzle.key}
        onSolved={() => {
          api.log(`KEY RECOVERED :: ${puzzle.key}`, 'good')
          api.log('300 years of "le chiffre indéchiffrable", undone by counting letters.', 'dim')
          api.solve()
        }}
        onFailed={(value) => {
          api.aiSays('Wrong length, wrong key, wrong century. Count the columns again.')
          api.fail(`REJECTED: "${value.toUpperCase()}".`)
        }}
      />
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L05',
  index: 5,
  codename: 'POLYALPHABET',
  title: 'Many alphabets, one weakness',
  difficulty: 'HARD',
  concepts: ['Vigenère cipher', 'Index of coincidence', 'Kasiski examination', 'Column analysis'],
  briefing: [
    'This archive predates NEXUS. It may explain how the grid was handed over.',
    'The field cipher uses a repeating keyword, so each letter is shifted by a different amount.',
    'Simple frequency analysis will fail. Structural analysis will not.',
  ],
  aiIntro: [
    'The archive you are reaching for is a confession.',
    'They encrypted it because they were ashamed, not because it was dangerous.',
    'Break it if you like. It will not make you feel better about your species.',
  ],
  aiDefeat: 'You counted coincidences until the key fell out. Charles Babbage did that in 1854. Try to be original.',
  tracePerSecond: 0.18,
  tools: ['vigenere', 'freq'],
  hints: [
    {
      cost: 6,
      text: 'Split the ciphertext into N columns, taking every Nth letter. At the right N, each column is a single Caesar shift and its index of coincidence jumps back toward 0.067.',
    },
    {
      cost: 9,
      text: 'The key length is between 5 and 7. Compare the IoC bars — the correct length stands clearly above the noise, as do its multiples.',
    },
    {
      cost: 12,
      text: 'Once you have the length, each column is solvable independently by χ². Auto-solve all columns and read the key off directly.',
    },
  ],
  codex: [
    {
      id: 'codex-vigenere',
      title: 'The Vigenère cipher',
      category: 'Classical Crypto',
      summary: 'A repeating keyword turns one Caesar cipher into several, interleaved.',
      body: [
        'Each letter of the key gives a shift, applied to the corresponding letter of the message; the key repeats for the length of the text.',
        '` plaintext  A T T A C K A T D A W N\n` key        C I P H E R C I P H E R\n` ciphertext C B I H G B C B S H A E',
        'Because the same plaintext letter maps to different ciphertext letters depending on position, the frequency histogram flattens out — which is exactly why simple frequency analysis fails.',
        'It was called "le chiffre indéchiffrable" for roughly three centuries. Then Babbage and Kasiski noticed the flaw: the key repeats, so the cipher is not one cipher but N interleaved Caesar ciphers.',
        '> Find N and you have not solved a hard problem — you have converted it into N easy ones.',
      ],
      realWorld:
        'The structure survives in modern crypto: a stream cipher is a Vigenère with a key as long as the message and no repetition. Everything hinges on that "no repetition".',
    },
    {
      id: 'codex-ioc',
      title: 'Index of coincidence',
      category: 'Classical Crypto',
      summary: 'The probability that two letters drawn at random from a text are identical.',
      body: [
        'For English the value is about 0.0667, because letters are unevenly distributed. For uniformly random text it is 1/26 ≈ 0.0385.',
        '` IoC = Σ nᵢ(nᵢ − 1) / N(N − 1)',
        'A monoalphabetic cipher preserves the IoC exactly — relabelling letters does not change how often two of them match. A polyalphabetic cipher pulls it toward random.',
        'The attack: split the ciphertext into N columns for every candidate N. At the wrong N the columns still mix alphabets and stay near 0.038. At the right N each column comes from one alphabet and jumps back to ~0.067.',
        'Kasiski examination is the independent cross-check: repeated trigrams in the ciphertext usually come from the same plaintext meeting the same key position, so the distance between them is a multiple of the key length. Factor the gaps and the common factor is your N.',
        '> Two unrelated statistical methods agreeing on the same key length is how you know you are right before you decrypt anything.',
      ],
      realWorld:
        'IoC is still used in automated cipher identification — it is a fast first-pass classifier for whether a blob is substitution, transposition, or genuinely encrypted.',
    },
  ],
  Component: Level05,
}

export default level
