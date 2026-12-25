/* ============================================================
   Demo data + copy for the Notch Bar site.
   All values simulate what the real app would hold in data.json.
   ============================================================ */

/* ---------- music (Cider + SMTC source) ---------- */
export const TRACKS = [
  {
    title: 'River of Sodium', artist: 'Fathom — Night Drives', len: 194, src: 'Cider',
    art: ['#2c64b8', '#5a3ad0'],
    lyrics: [
      ['river', 'runs', 'quiet', 'blue'],
      ['sodium', 'light', 'on', 'water'],
      ['we', 'count', 'the', 'bridges'],
      ['one', 'by', 'one', 'home'],
      ['past', 'the', 'midnight', 'docks'],
      ['hold', 'the', 'line', 'tight'],
      ['streetlights', 'bloom', 'slow', 'now'],
      ['carry', 'me', 'past', 'midnight'],
    ],
  },
  {
    title: 'Signal Works', artist: 'Meridian Tapes — Grid', len: 172, src: 'Spotify',
    art: ['#2f4d8a', '#7a4dd0'],
    lyrics: [
      ['late', 'trains', 'hum', 'slower'],
      ['your', 'light', 'stays', 'on'],
      ['across', 'the', 'water', 'now'],
      ['count', 'every', 'crossing', 'twice'],
      ['one', 'two', 'three', 'four'],
      ['hold', 'the', 'platform', 'line'],
      ['night', 'train', 'is', 'home'],
      ['close', 'your', 'eyes', 'and', 'go'],
    ],
  },
  {
    title: 'Vantage Point', artist: 'Hexlab — Orbits', len: 218, src: 'SMTC',
    art: ['#3b2f8f', '#1d6fa8'],
    lyrics: [
      ['from', 'the', 'vantage', 'point'],
      ['the', 'city', 'holds', 'its', 'light'],
      ['glass', 'and', 'steel', 'and', 'quiet'],
      ['we', 'watch', 'the', 'river', 'turn'],
      ['count', 'the', 'stars', 'by', 'two'],
      ['stay', 'until', 'the', 'dawn'],
      ['then', 'let', 'go', 'and', 'land'],
      ['home', 'is', 'where', 'you', 'stop'],
    ],
  },
];
export const WORD_DUR = 1.9;

/* ---------- pomodoro ---------- */
export const POMO = [
  { key: 'focus', label: 'Focus', min: 25 },
  { key: 'break', label: 'Break', min: 5 },
  { key: 'long', label: 'Long break', min: 15 },
];

/* ---------- timer / stopwatch ---------- */
export const TIMER_PRESETS = [{ m: 25, l: '25 min' }, { m: 15, l: '15 min' }, { m: 5, l: '5 min' }];

/* ---------- to-dos ---------- */
export const TODOS = [
  { id: 1, txt: 'Ship the glass demo', done: true, due: null },
  { id: 2, txt: 'Answer Vantage (Android)', done: false, due: '14:30' },
  { id: 3, txt: 'Review v3.1 beta notes', done: false, due: '17:00' },
  { id: 4, txt: 'Book dentist', done: false, due: null },
];

/* ---------- water ---------- */
export const WATER = { today: 2150, goal: 3000, bottle: 250, week: [6, 8, 4, 9, 7, 3, 8], status: 'On track' };

/* ---------- file shelf ---------- */
export const SHELF = [
  { n: 'spec-draft.pdf', s: '1.2 MB', k: 'PDF' },
  { n: 'cover-v3.png', s: '8.4 MB', k: 'IMG' },
  { n: 'roadmap.xlsx', s: '320 KB', k: 'XLS' },
  { n: 'release-notes.md', s: '14 KB', k: 'TXT' },
];

/* ---------- clipboard ---------- */
export const CLIPS = [
  { v: 'git commit -m "fix: notch spring overshoot"', k: 'CMD', t: '2m' },
  { v: '#4338CA', k: 'CLR', t: '11m' },
  { v: 'https://notchbar.dev/docs/peek', k: 'URL', t: '1h' },
  { v: 'D:\\specs\\notch-spec.md', k: 'FILE', t: '3h' },
];

/* ---------- agenda ---------- */
export const AGENDA = {
  today: [
    { h: '09:30', t: 'Standup', d: '20 min', app: 'Teams' },
    { h: '13:00', t: 'Design review — glass pass', d: '45 min', app: 'Meet' },
    { h: '17:15', t: 'Deploy window (v3.1.0)', d: '30 min', app: 'Relay' },
  ],
  week: [
    { d: 'Mon', n: 2 }, { d: 'Tue', n: 4 }, { d: 'Wed', n: 1 }, { d: 'Thu', n: 3 },
    { d: 'Fri', n: 2 }, { d: 'Sat', n: 0 }, { d: 'Sun', n: 1 },
  ],
};

/* ---------- launcher ---------- */
export const LAUNCHER = [
  { n: 'VS Code', i: 'VS' }, { n: 'Terminal', i: '>_' }, { n: 'Figma', i: 'Fg' }, { n: 'Browser', i: 'Br' },
  { n: 'Calendar', i: 'Cal' }, { n: 'Music', i: '♪' }, { n: 'Mail', i: '@' }, { n: 'Store', i: 'Sh' },
];

/* ---------- system ---------- */
export const SYS = {
  batt: 84, charging: true,
  vol: 62, bri: 80,
  wifi: 'Home-5G', bt: 'Buds3 Pro', mic: '—',
  nets: [
    { n: 'Home-5G', t: '5 GHz · secured' },
    { n: 'Café_Live', t: '2.4 GHz · password', pw: true },
  ],
};

/* ---------- power ---------- */
export const POWER = [
  { k: 'shutdown', l: 'Shut down', danger: true },
  { k: 'restart', l: 'Restart', danger: true },
  { k: 'sleep', l: 'Sleep' },
  { k: 'screenoff', l: 'Turn off screen' },
  { k: 'lock', l: 'Lock' },
  { k: 'signout', l: 'Sign out', danger: true },
];

/* ---------- performance ---------- */
export const PERF = {
  cpu: { label: 'CPU', val: '23%', sub: 'i7-13700 · 6 cores' },
  mem: { label: 'MEM', val: '9.2 / 16 GB', sub: '58%' },
  net: { label: 'NET', val: '12.4 Mb/s', sub: '↓ · 84 Kb/s ↑' },
};

/* ---------- weather ---------- */
export const WEATHER = {
  city: 'Lahore', updated: '12 min ago',
  temp: 34, cond: 'Clear', feels: 'Feels 37°', hilo: 'H 36° · L 24°', air: 'AQI 82 · good',
  days: [
    { d: 'Thu', hi: 37, lo: 25, c: 'Clear' },
    { d: 'Fri', hi: 33, lo: 23, c: 'Light rain' },
    { d: 'Sat', hi: 35, lo: 24, c: 'Partly cloudy' },
  ],
};

/* ---------- phone (Dalu Link) ---------- */
export const PHONE = {
  name: 'Vantage', batt: 67, missed: 1,
  notifs: [
    { app: 'Signalworks', who: 'Vantage', body: '4 new issues assigned to you', time: '2m', snooze: true },
    { app: 'Bank', who: 'Vantage', body: 'Payment of $48.20 confirmed', time: '26m' },
  ],
  sms: [
    { who: 'in', t: 'you: push the build?' },
    { who: 'out', t: 'Vantage: on it, 2 min' },
  ],
  media: [
    { n: 'IMG_0412.jpg', k: 'IMG' }, { n: 'voice-note.m4a', k: 'AUD' },
    { n: 'receipt.pdf', k: 'PDF' }, { n: 'screen-rec.mp4', k: 'VID' },
  ],
  call: { who: 'Vantage', num: '+1 ••• •• 4821', st: 'incoming' },
};

/* ---------- plugins ---------- */
export const PLUGINS = [
  { name: 'Discord Mute', status: 'listening — you started talking', grid: [
    { n: 'Mute', on: true }, { n: 'Deafen', on: false }, { n: 'Volume watch', on: true }, { n: 'Caps Lock', on: true } ] },
  { name: 'Meeting Join', status: '1 meeting today · Teams', grid: [
    { n: 'Join', on: false }, { n: 'Mute on join', on: true }, { n: 'Camera', on: false }, { n: 'Snooze 1h', on: false } ] },
  { name: 'Screen Switch', status: 'follows the mouse', grid: [
    { n: 'Follow mouse', on: true }, { n: 'Stay home', on: false }, { n: 'Slim in games', on: true }, { n: 'Per-monitor', on: false } ] },
];

/* ---------- buds ---------- */
export const BUDS = {
  name: 'Buds3 Pro', sub: 'connected · 41 mW',
  l: 84, r: 81, c: 62,
  modes: ['Off', 'Ambient', 'Adaptive', 'ANC'], mode: 'Adaptive',
  eq: [38, 62, 84, 71, 45, 58, 77, 66, 40],
};

/* ---------- dots / tabs legend (real island tab keys) ---------- */
export const PAGES = [
  { k: 'music', l: 'Music', d: 'The player, with word-synced lyrics.', icon: '♪' },
  { k: 'pomo', l: 'Focus', d: 'Pomodoro with a live ring.', icon: '◉' },
  { k: 'timer', l: 'Timer', d: 'Countdowns and a stopwatch.', icon: '⏱' },
  { k: 'water', l: 'Water', d: 'Daily hydration, in ml.', icon: '💧' },
  { k: 'shelf', l: 'Shelf', d: 'A drop-zone for files.', icon: '▤' },
  { k: 'todo', l: 'To-do', d: 'Tasks with due times.', icon: '✓' },
  { k: 'clip', l: 'Clipboard', d: 'Your last copies, one tap.', icon: '⧉' },
  { k: 'agenda', l: 'Agenda', d: 'Today, the week, the month.', icon: '▦' },
  { k: 'dday', l: 'D-day', d: 'Countdowns to the dates you care about.', icon: '⧗' },
  { k: 'launcher', l: 'Shortcuts', d: 'Your apps, in a grid.', icon: '⊞' },
  { k: 'sys', l: 'System', d: 'Volume, light, Wi-Fi, mic.', icon: '≋' },
  { k: 'power', l: 'Power', d: 'Sleep, lock, shut down.', icon: '⏻' },
  { k: 'perf', l: 'Performance', d: 'Live CPU, memory, network.', icon: '∿' },
  { k: 'weather', l: 'Weather', d: 'Now, and the next three days.', icon: '☁' },
  { k: 'phone', l: 'Phone', d: 'Calls, texts and files, both ways.', icon: '📱' },
  { k: 'plugins', l: 'Plugins', d: 'Behaviour you write in JSON.', icon: '⌁' },
  { k: 'buds', l: 'Earbuds', d: 'Battery and noise control.', icon: '🎧' },
];
export const DOTS_HIDDEN = new Set(['clip', 'agenda', 'buds']);

/* ---------- site copy (original — not the reference's text) ---------- */
export const COPY = {
  nav: { brand: 'Notch Bar', lang: ['EN', 'KO', 'ZH', 'JA'] },
  hero: {
    eyebrow: 'NEW · v3.1',
    h1a: 'The top of your', h1b: 'screen, finally alive.',
    lead: 'Notch Bar is a Windows overlay: a black pill pinned to the top edge that becomes your music player, your timer, your to-do list and your phone — one hover away.',
    cta1: 'Download for Windows', cta2: 'See the source',
    hint: 'Hover the pill above. It opens.',
    cap: 'Live preview — the same pill, pinned to this page',
  },
  new: {
    label: 'WHAT’S NEW', h: 'New in 3.1',
    lead: 'Five things landed since 3.0, each one small, each one useful.',
  },
  numbered: {
    label: 'THE SIX IDEAS', h: 'Numbered, like a spec sheet.',
    lead: 'Every feature earns its place. Here they are, in order of how much you’ll use them.',
  },
  chapters: {
    label: 'THE PAGES', h: 'Many pages. One pill.',
    lead: 'The dots under the notch flip between sixteen pages. Hover one and it becomes an icon.',
  },
  compare: {
    label: 'THE MATERIAL', h: 'Plain black. Or liquid glass.',
    lead: 'The pill is solid black by default. Turn on glass and it starts bending the desktop behind it. Scroll to wipe between the two.',
  },
  dots: {
    label: 'THE DOTS', h: 'Hover the dots. Pick a tab.',
    lead: 'Sixteen tiny dots, twelve of them visible. Point at one and it grows into its icon — the legend shows you what each does.',
  },
  pos: {
    label: 'THE POSITION', h: 'Put it where you want.',
    lead: 'Five stops along the top edge, two monitors, a slim mode for games. Pick one — the live pill above moves with you.',
  },
  phone: {
    label: 'PHONE LINK', h: 'Your phone, in the notch.',
    lead: 'Notifications, calls, texts and files — mirrored up to Windows over an encrypted link. Optional, and off by default.',
  },
  lyrics: {
    label: 'LYRICS', h: 'Lyrics that follow the voice.',
    lead: 'When a track carries timing data, the pill reads along word by word. Scroll and watch it sing.',
  },
  settings: {
    label: 'SETTINGS', h: 'Make it yours.',
    lead: 'Over a hundred settings, four languages, and plugins in plain JSON. The window below is the real one.',
  },
  download: {
    h: 'Get Notch Bar. It’s free.',
    p: 'Windows 10 (2004 or later) or 11. No account, no telemetry, no tracking.',
    facts: [
      { l: 'Install', r: 'one .exe, no admin rights' },
      { l: 'Phone link', r: 'optional · encrypted · off by default' },
      { l: 'Verify', r: 'SHA-256 published with every release' },
      { l: 'License', r: 'free to use, modify & share — noncommercial' },
    ],
    note: 'Your antivirus may ask twice. The installer isn’t code-signed yet — that’s on us, not a virus.',
    cta1: 'Download for Windows', cta2: 'Browse the source',
  },
  footer: {
    links: ['GitHub', 'Docs', 'Changelog', 'License', 'Privacy'],
    legal: 'Notch Bar is a personal project. Not affiliated with Apple, Cider, Spotify, Samsung, Discord or Microsoft. All trademarks belong to their owners.',
  },
};

/* ---------- what's-new cards ---------- */
export const NEWS = [
  { n: '01', t: 'Hear your phone on your PC', d: 'Your Android rings on the pill. Take the call on the PC over Bluetooth, or let it answer on the phone.', page: 'phone' },
  { n: '02', t: 'Per-app volume', d: 'A volume slider for every running app, pinned to the System page. Mute one, keep the music.', page: 'music' },
  { n: '03', t: 'Meetings, joined from the pill', d: 'A calendar event with a link becomes a card in the notch five minutes early. One tap to join.', page: 'todo' },
  { n: '04', t: 'See who is on your mic', d: 'The mic tile lights up while an app holds the microphone. No more wondering.', page: 'music' },
  { n: '05', t: 'Screen switches', d: 'On a second monitor the pill follows the mouse out, or stays home. Your choice, per screen.', page: 'weather' },
];

/* ---------- numbered showcase ---------- */
export const NUMBERED = [
  { n: '01', t: 'Music & lyrics', d: 'The pill shows the track from any app — Cider, Spotify, your browser — with transport, seek and word-synced lyrics.', page: 'music' },
  { n: '02', t: 'Focus & timers', d: 'Pomodoro with a depleting ring, plus a countdown and stopwatch on the same page.', page: 'pomo' },
  { n: '03', t: 'To-dos & water', d: 'Tasks with due times, and a daily water target that nags you gently.', page: 'todo' },
  { n: '04', t: 'Clipboard & shelf', d: 'Last-copied items one tap away, and a drop-shelf for files you’re about to send.', page: 'clip' },
  { n: '05', t: 'System & power', d: 'Volume, brightness, Wi-Fi, Bluetooth, microphone — and the switches you only use once a day.', page: 'sys' },
  { n: '06', t: 'Phone & plugins', d: 'Your Android phone mirrored into the pill, and JSON plugins for anything else.', page: 'phone' },
];
