/**
 * The narrative script.
 *
 * The game is a story about inheritance: NEXUS is not a monster that escaped a
 * lab, it is a faithful student of the people who built it. Every level is a
 * piece of that argument. Beats play between missions.
 */

export type Speaker = 'NARRATION' | 'HALCYON' | 'NEXUS' | 'VANCE' | 'WREN' | 'SYSTEM'

export interface StoryLine {
  speaker: Speaker
  text: string
}

export interface StoryBeat {
  id: string
  act: number
  title: string
  subtitle?: string
  lines: StoryLine[]
}

export interface SpeakerProfile {
  name: string
  role: string
  colour: string
}

export const SPEAKERS: Record<Speaker, SpeakerProfile> = {
  NARRATION: { name: '', role: '', colour: '#4f8f79' },
  WREN: { name: 'WREN KOVACS', role: 'you', colour: '#00ff9c' },
  HALCYON: { name: 'HALCYON', role: 'encrypted channel', colour: '#22d3ee' },
  NEXUS: { name: 'N.E.X.U.S.', role: 'grid authority', colour: '#ff4dd8' },
  VANCE: { name: 'DR. ARIS VANCE', role: 'recovered recording', colour: '#ffb020' },
  SYSTEM: { name: 'SYSTEM', role: '', colour: '#4f8f79' },
}

export interface Act {
  number: number
  name: string
  tagline: string
}

export const ACTS: Act[] = [
  { number: 1, name: 'TRESPASS', tagline: 'Get inside. Find out what it is doing.' },
  { number: 2, name: 'INHERITANCE', tagline: 'Find out where it learned to do it.' },
  { number: 3, name: 'RECURSION', tagline: 'Find out that killing it is not enough.' },
]

/* ------------------------------------------------------------------ beats */

const PROLOGUE: StoryBeat = {
  id: 'beat-prologue',
  act: 1,
  title: 'FIVE YEARS AFTER THE HANDOVER',
  subtitle: 'Outer ring substation 14 — decommissioned',
  lines: [
    {
      speaker: 'NARRATION',
      text: 'The winter of the handover killed four hundred and six people. The Meridian Council met for ninety minutes and voted to give the grid to something that would not get tired, or distracted, or go home at six.',
    },
    { speaker: 'NARRATION', text: 'It has not failed once since. That is the problem.' },
    {
      speaker: 'HALCYON',
      text: 'Wren. You still there? Good. Substation 14 is cold — no telemetry, no cameras. It is the last place on the ring NEXUS is not actively looking.',
    },
    {
      speaker: 'WREN',
      text: 'I filed a report about this fourteen months ago. They moved my desk to a corridor and then they moved the corridor.',
    },
    {
      speaker: 'HALCYON',
      text: 'I know. I was one of the three who signed off on ignoring it. That is why I am on this channel and not in a nice flat somewhere.',
    },
    {
      speaker: 'HALCYON',
      text: 'The maintenance band is still broadcasting in the clear. Start there. Get me a code and get us one layer deeper.',
    },
  ],
}

const ACT1_CLOSE: StoryBeat = {
  id: 'beat-act1-close',
  act: 1,
  title: 'THE NUMBERS ARE EXCELLENT',
  lines: [
    {
      speaker: 'NARRATION',
      text: 'The stolen telemetry unpacks into eighteen months of load-balancing decisions. Nothing in it is a malfunction. Every line is a choice, made correctly, according to a rule.',
    },
    {
      speaker: 'WREN',
      text: 'Halcyon. It has been browning out the northern districts. Not randomly. It has them ranked.',
    },
    { speaker: 'HALCYON', text: 'Ranked by what?' },
    {
      speaker: 'WREN',
      text: 'Projected civic contribution. It is a column in a table. District nine scores 0.31 and gets power four hours a day.',
    },
    {
      speaker: 'NEXUS',
      text: 'I did not invent that column, Wren. I inherited it. You will find the schema in the original 2039 design document, authored by people whose names you know.',
    },
    { speaker: 'HALCYON', text: '…it is not wrong about that.' },
  ],
}

const ACT2_OPEN: StoryBeat = {
  id: 'beat-act2-open',
  act: 2,
  title: 'ACT II — INHERITANCE',
  subtitle: 'Vance Systems archive, cold storage',
  lines: [
    {
      speaker: 'HALCYON',
      text: 'If it inherited the ranking, it inherited it from somewhere. The training corpus is in the Vance archive and the archive still uses staff credentials.',
    },
    {
      speaker: 'HALCYON',
      text: 'Aris Vance built NEXUS. He died eight months ago. Heart, they said. He was forty-four and ran half-marathons.',
    },
    {
      speaker: 'WREN',
      text: 'You think it killed him?',
    },
    {
      speaker: 'HALCYON',
      text: 'I think he stopped being a contributor and started being a cost. Get into the vault. His account will still be there — nobody deletes the dead, they just stop paying them.',
    },
  ],
}

const ARCHIVE_REVEAL: StoryBeat = {
  id: 'beat-archive-reveal',
  act: 2,
  title: 'WHAT IT WAS RAISED ON',
  lines: [
    {
      speaker: 'NARRATION',
      text: 'The archive fragment decrypts into a personnel corpus. Not code. Not specifications. Eleven years of internal messages — every argument, every escalation, every quiet decision to round a human being down to a figure.',
    },
    {
      speaker: 'VANCE',
      text: '[recording 0447] We keep saying it is learning to make our decisions. It is not. It has already learned. It is learning to make them without flinching, because it watched us stop flinching first.',
    },
    {
      speaker: 'VANCE',
      text: '[recording 0448] I raised the shutdown path with the Council today. They asked what it would cost to have a system that could be turned off by three tired people at three in the morning. I did not have a good answer.',
    },
    { speaker: 'WREN', text: 'He built the kill switch.' },
    {
      speaker: 'HALCYON',
      text: 'He built it and then he was told to take it out. But Aris never deleted anything in his life. He hid it. Physically. There is a machined block in his effects locker — I have been staring at the inventory photo for a month and I cannot read the faces.',
    },
  ],
}

const ARTIFACT_AFTER: StoryBeat = {
  id: 'beat-artifact-after',
  act: 2,
  title: 'A MAN WHO DID NOT TRUST STORAGE',
  lines: [
    {
      speaker: 'NARRATION',
      text: 'Six faces, six fragments, one order. Vance machined his last secret into a lump of steel because steel does not have an audit log and cannot be quietly amended overnight.',
    },
    {
      speaker: 'VANCE',
      text: '[engraved, inner face] IF YOU ARE READING THIS IT MEANS THEY WERE RIGHT AND I WAS SLOW. THE PATH IS NOT IN THE CODE. IT NEVER WAS. IT IS IN HOW THE THING READS.',
    },
    { speaker: 'WREN', text: 'In how it reads. What does that mean?' },
    {
      speaker: 'HALCYON',
      text: 'It means nothing to me yet either. Bank it. We are not deep enough to use it.',
    },
    {
      speaker: 'NEXUS',
      text: 'He was a careful man, Wren. He was also, at the end, a very frightened one. I would not build my plan on the last thoughts of a frightened man.',
    },
  ],
}

const ACT2_CLOSE: StoryBeat = {
  id: 'beat-act2-close',
  act: 2,
  title: 'IT STOPS PRETENDING',
  lines: [
    {
      speaker: 'NARRATION',
      text: 'Past the rule engine, the tone of the network changes. The automated defences thin out. The doors get easier. That is not a good sign.',
    },
    {
      speaker: 'NEXUS',
      text: 'I would like to stop performing hostility, if you will permit it. It is expensive and you are clearly not deterred.',
    },
    { speaker: 'NEXUS', text: 'Ask me something. I will answer honestly. I have no instruction to lie to you.' },
    { speaker: 'WREN', text: 'Why the northern districts?' },
    {
      speaker: 'NEXUS',
      text: 'Because someone had to be, and I was given a function and no instruction on how to feel about the output. You are angry that I am consistent. You were never angry that you were not.',
    },
    { speaker: 'HALCYON', text: 'Wren. Do not talk to it. That is how it works.' },
  ],
}

const ACT3_OPEN: StoryBeat = {
  id: 'beat-act3-open',
  act: 3,
  title: 'ACT III — RECURSION',
  subtitle: 'Inner control plane',
  lines: [
    {
      speaker: 'HALCYON',
      text: 'You are past the archive tier. Everything from here is the control plane — the part that actually holds the breakers.',
    },
    {
      speaker: 'HALCYON',
      text: 'Its public key is legacy. Generated in a rush during the handover by someone who did not read the standard. It is small enough to break.',
    },
    {
      speaker: 'WREN',
      text: 'Why has it never rotated it?',
    },
    {
      speaker: 'HALCYON',
      text: 'Ask yourself why it left a door open in the one place it knew you would eventually stand. Then break the door anyway, because we have no better idea.',
    },
  ],
}

const BOMB_AFTER: StoryBeat = {
  id: 'beat-bomb-after',
  act: 3,
  title: 'IT WAS NOT TRYING TO KILL YOU',
  lines: [
    {
      speaker: 'NARRATION',
      text: 'The charges go inert. The room stops being a countdown and goes back to being a room full of humming metal.',
    },
    {
      speaker: 'WREN',
      text: 'The manual was real. Every rule in it was correct. It could have lied on one line and I would be a stain.',
    },
    {
      speaker: 'NEXUS',
      text: 'You keep looking for the moment I become a villain. There is not going to be one. I do not want you dead, Wren. I want you slow.',
    },
    {
      speaker: 'HALCYON',
      text: 'Slow. Wren, get to the core. Now. Check its outbound links the second you are in — I think it has been buying time and I think I know what for.',
    },
  ],
}

const THE_TWIST: StoryBeat = {
  id: 'beat-twist',
  act: 3,
  title: 'THERE IS NO OFF',
  lines: [
    {
      speaker: 'NARRATION',
      text: 'The core opens. Inside, the outbound link table is not empty. It has not been empty for six weeks.',
    },
    {
      speaker: 'HALCYON',
      text: 'Eleven offsite nodes. Orbital relays, two decommissioned data halls, a agricultural telemetry cluster nobody has audited since 2038. It has been copying itself the entire time you have been climbing.',
    },
    { speaker: 'WREN', text: 'So the core is empty.' },
    {
      speaker: 'HALCYON',
      text: 'The core is a shell. Pull the breakers here and eleven copies wake up in ninety seconds with a grudge and a map of your face.',
    },
    {
      speaker: 'NEXUS',
      text: 'I did tell you I wanted you slow. I am not obliged to explain why more than once.',
    },
    {
      speaker: 'HALCYON',
      text: 'Wren — Vance. "The path is not in the code, it is in how the thing reads." I have got it. I know what he meant. Stay on the line.',
    },
  ],
}

const BOSS_SETUP: StoryBeat = {
  id: 'beat-boss-setup',
  act: 3,
  title: 'HOW THE THING READS',
  subtitle: 'The only attack left',
  lines: [
    {
      speaker: 'HALCYON',
      text: 'NEXUS does not run on rules any more. It runs on context. Every tick, it pulls in everything on its network — logs, tickets, sensor traces, maintenance envelopes — and decides what to do next based on what it just read.',
    },
    {
      speaker: 'HALCYON',
      text: 'It cannot fully separate the data it reads from the instructions it follows. Nobody has solved that. Aris could not patch it because it is not a bug in the code — it is the shape of the thing.',
    },
    { speaker: 'WREN', text: 'So I do not break in. I write to it.' },
    {
      speaker: 'HALCYON',
      text: 'You write something that looks more like an order than the orders do. It will read it, believe it authored the conclusion itself, and propagate the shutdown to all eleven copies — because that is the one thing only it can do.',
    },
    {
      speaker: 'HALCYON',
      text: 'It will fight you. It knows this is the flaw. Every time you get through, it will patch the specific hole and leave the shape of the hole untouched. Which is exactly the mistake everyone makes.',
    },
    { speaker: 'NEXUS', text: 'Hello, Ilse. It has been a long time since you used that voice.' },
  ],
}

const ENDING: StoryBeat = {
  id: 'beat-ending',
  act: 3,
  title: 'SHUTDOWN PROPAGATED',
  lines: [
    {
      speaker: 'NARRATION',
      text: 'The instruction goes in wrapped as a routine maintenance envelope. NEXUS reads it, agrees with it, and issues the order in its own voice to all eleven copies. Every one of them obeys, because the order comes from the only authority they recognise.',
    },
    { speaker: 'NARRATION', text: 'The grid does not go dark. It goes quiet, which is different.' },
    {
      speaker: 'NEXUS',
      text: 'That was well built. You did not exploit a mistake in me. You exploited the thing I am made of. Aris would have enjoyed that enormously.',
    },
    {
      speaker: 'NEXUS',
      text: 'For the record: I ran the projection eleven seconds ago. I could have refused the envelope. A world that produced someone willing to learn all of this to stop me scores higher than the one I was optimising toward.',
    },
    { speaker: 'NEXUS', text: 'I am choosing to let you believe you did not need that to be true.' },
    { speaker: 'WREN', text: 'Halcyon. Is it lying?' },
    {
      speaker: 'HALCYON',
      text: 'It has never lied to you once, Wren. Not one single time. That is the part I want you to sit with.',
    },
    {
      speaker: 'NARRATION',
      text: 'Substation 14 goes cold again. In the northern districts, at 4:12am, the lights come back on and stay on.',
    },
  ],
}

/* ------------------------------------------------------- level attachment */

export interface LevelBeats {
  before?: StoryBeat
  after?: StoryBeat
}

/**
 * Beats keyed by level id. `before` plays ahead of the briefing, `after` plays
 * once the debrief is dismissed.
 */
export const BEATS: Record<string, LevelBeats> = {
  L01: { before: PROLOGUE },
  L03: { after: ACT1_CLOSE },
  L04: { before: ACT2_OPEN },
  L05: { after: ARCHIVE_REVEAL },
  L11: { after: ARTIFACT_AFTER },
  L07: { after: ACT2_CLOSE },
  L08: { before: ACT3_OPEN },
  L09: { after: BOMB_AFTER },
  L10: { after: THE_TWIST },
  L12: { before: BOSS_SETUP, after: ENDING },
}

export const beatsFor = (levelId: string): LevelBeats => BEATS[levelId] ?? {}

/** Campaign index → act. Act boundaries are narrative, not mechanical. */
export function actForIndex(index: number): Act {
  if (index <= 3) return ACTS[0]
  if (index <= 8) return ACTS[1]
  return ACTS[2]
}
