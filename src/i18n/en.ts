import type { Dict } from './es'

export const en: Dict = {
  common: { loading: 'Loading…', version: 'Camelot v{v}' },
  lang: { toggle: 'Switch language to Spanish', current: 'EN' },
  nav: {
    aria: 'Views',
    wheel: { short: 'Wheel', long: 'Key wheel' },
    progressions: { short: 'Progs.', long: 'Progressions' },
    theory: { short: 'Theory', long: 'Theory and study' },
    profile: { short: 'Profile', long: 'Profile' },
    admin: { short: 'Admin', long: 'Admin panel' },
  },
  notation: {
    aria: 'Notation',
    dual: { label: 'Dual', hint: 'Camelot + Open Key' },
    camelot: { label: 'Camelot', hint: 'Rekordbox / Serato / VDJ' },
    openkey: { label: 'Open Key', hint: 'Traktor' },
    classic: { label: 'Classic', hint: 'Music theory' },
  },
  theme: { toLight: 'Switch to light mode', toDark: 'Switch to dark mode' },
  wheel: { aria: 'Harmonic wheel of 24 keys' },
  card: {
    aria: 'Card for {key}',
    enharmonic: 'Enharmonic: {value}',
    rescue: '🆘 3 s rescue',
    eq: 'EQ: ',
    goTo: 'Go to {key}',
    movesAria: '{title} moves',
  },
  mode: {
    aria: 'Work mode',
    cabina: { label: 'Booth', hint: 'Club · mobile' },
    estudio: { label: 'Studio', hint: 'Home · desktop' },
  },
  cabina: {
    anchorAria: 'Anchor key {key}. Tap to show or hide the wheel and other moves',
    next: 'Next move',
    more: 'More',
    less: 'Less',
    moreAria: 'Show wheel and other moves',
    lessAria: 'Hide wheel and other moves',
  },
  wakeLock: {
    active: '● Screen kept awake',
    inactive: '○ Screen not locked awake',
    unsupported: '– Keep-awake not available',
    error: '⚠ Could not keep the screen awake',
  },
  iosInstall: {
    regionAria: 'Install recommendation for iPhone and iPad',
    title: 'Install Camelot to keep your library safe',
    body: "Safari deletes data from sites you don't open for 7 days. Tap Share → Add to Home Screen and your library stays safe.",
    dismiss: 'Dismiss',
    dismissAria: 'Dismiss install notice',
  },
  risk: { safe: 'Safe', medium: 'Medium', high: 'Risky' },
  rescue: [
    {
      titulo: 'Diagnose in 1 second',
      accion: 'Listen for whether the clash is in the low end (basses) or in the melodies and vocals.',
    },
    {
      titulo: 'Cut one bass instantly',
      accion:
        'The bass rules the harmony. Two basses at once cause beating and phase cancellation: pull the low EQ of one.',
    },
    {
      titulo: 'Recalculate from the track still playing',
      accion:
        'Take neighbours of the track that stays on air, never of the one that left or the previous playlist. This avoids a second clash.',
    },
  ],
  moves: {
    same: {
      label: 'Same key',
      emotion: 'Total continuity: the vibe does not change, it just moves forward.',
      eq: 'Long blend; cut the incoming lows and cross the basses carefully.',
    },
    relative: {
      label: 'Relative major/minor',
      emotion: 'From A to B the light opens and euphoria rises; from B to A it darkens and deepens.',
      eq: 'Same notes: blend softly and, if needed, trim mids so the colour changes.',
    },
    'fifth-up': {
      label: 'Fifth up',
      emotion: 'Energy rises naturally, with a sense of forward motion.',
      eq: 'Swap the lows within one bar and open the incoming highs gradually.',
    },
    'fifth-down': {
      label: 'Fifth down',
      emotion: 'Releases tension and softens the atmosphere without losing flow.',
      eq: 'High-pass on the outgoing track and bring the new lows in gradually.',
    },
    'diagonal-up': {
      label: 'Diagonal up',
      emotion: 'Energy rises and the colour shifts at the same time.',
      eq: 'Short blend with firm bass cuts; watch the mids of vocals and pads.',
    },
    'diagonal-down': {
      label: 'Diagonal down',
      emotion: 'Energy drops and the colour turns toward another shade.',
      eq: 'Pull mids from the outgoing track and let the new one in through the lows.',
    },
    'energy-boost': {
      label: 'Energy Boost (+1 tone)',
      emotion: 'A strongly marked energy jump: ideal for key moments.',
      eq: 'Do it on a break or a hard cut; keep the incoming bass from overlapping the outgoing one.',
    },
    parallel: {
      label: 'Parallel / modal interchange',
      emotion: 'Same tonic, different character: minor to major brightens, major to minor darkens.',
      eq: 'Use a section without melody (percussion or bass only) so the change does not clash.',
    },
    'pay-attention': {
      label: 'Minor third up (Pay Attention Mix)',
      emotion: 'An unexpected turn that grabs the crowd’s attention.',
      eq: 'Enter with an acapella, effects or percussion only; avoid overlapping basslines.',
    },
    jaws: {
      label: 'Chromatic modulation +1 semitone (Jaws Mix)',
      emotion: 'Rising “shark” tension: the change is felt and noticed.',
      eq: 'Raise pitch ~6 % without Key Lock (= +1 semitone) gradually or cut dry; use few melodic layers.',
    },
  },
  mood: {
    '1A': 'Descending and deep · dense texture',
    '2A': 'Sustained tension · hypnotic texture',
    '3A': 'Descending and sober · opaque texture',
    '4A': 'Building tension · dense texture',
    '5A': 'Firm and low · central weight',
    '6A': 'Descending and warm · enveloping texture',
    '7A': 'Looking back · warm, close texture',
    '8A': 'Centre of gravity · neutral pivot',
    '9A': 'Floating · open, melodic texture',
    '10A': 'Contained · low, sustained tension',
    '11A': 'Rising and dark · enveloping texture',
    '12A': 'Rising and cold · metallic texture',
    '1B': 'Rising and bright · open texture',
    '2B': 'Expansive · luminous texture',
    '3B': 'Descending and soft · warm texture',
    '4B': 'Gradual rise · soul texture',
    '5B': 'Stable and wide · round texture',
    '6B': 'Fluid advance · light texture',
    '7B': 'Open and light · soft pulse',
    '8B': 'Centre of gravity · clean texture',
    '9B': 'Rising · bright, rhythmic texture',
    '10B': 'Marked rise · wide texture',
    '11B': 'Energy peak · intense texture',
    '12B': 'Rising and bright · high tension',
  },
  tips: {
    major: [
      'Use long blends (16–32 bars) to keep the festive atmosphere.',
      'Cut the incoming track’s lows (low EQ) before dropping the kick.',
      'Boost the incoming track’s upper mids to add brightness without clipping.',
    ],
    minor: [
      'Blend with gradual bass cuts: minor basslines clash easily.',
      'Use a high-pass filter on the outgoing track to leave room for the new groove.',
      'Mind the mids: pull back the outgoing track’s vocals/pads as the new one enters.',
    ],
  },
}
