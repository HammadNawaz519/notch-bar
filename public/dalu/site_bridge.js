/* ============================================================
   site_bridge.js — browser backend for the REAL Dalu island.
   Loaded BEFORE island/tauri_bridge.js, which then sees
   window.pywebview.api and stands aside. All island pages
   (music, lyrics, focus, timer, water, shelf, todo, clipboard,
   agenda, launcher, system, power, performance, weather, phone,
   dday, plugins, buds) run against the sample data here.
   The landing page drives it with postMessage: { src:'notchsite' }.
   ============================================================ */
(function () {
  'use strict';
  if (window.pywebview && window.pywebview.api) return;
  window.pywebview = { api: {} };   /* truthy placeholder so island/tauri_bridge.js stands aside */

  var NOW = Date.now();

  /* ---------- helpers ---------- */
  function svgArt(a, b, glyph) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/>' +
      '</linearGradient></defs>' +
      '<rect width="300" height="300" fill="url(#g)"/>' +
      '<text x="150" y="178" font-size="92" text-anchor="middle" fill="rgba(255,255,255,0.82)" font-family="Arial, sans-serif">' + glyph + '</text></svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
  }
  /* word-synced lyrics: lines[{text, start, words:[{text,start,end,space}]}] */
  function makeLyric(lines, lineGap, wDur) {
    var t = 1.4;
    return lines.map(function (words) {
      var ws = words.map(function (w) {
        var o = { text: w, start: t, end: t + wDur, space: true };
        t += wDur * 1.06;
        return o;
      });
      t += lineGap;
      return { text: ws.map(function (w) { return w.text; }).join(' '), start: ws[0].start, words: ws };
    });
  }

  var TRACKS = [
    {
      title: 'River of Sodium', artist: 'Fathom', album: 'Night Drives', trackId: 'river-of-sodium',
      duration: 156, art: svgArt('#1d4ed8', '#0f172a', 'R'),
      lyrics: makeLyric([
        ['river', 'runs', 'quiet', 'blue'], ['sodium', 'light', 'on', 'water'],
        ['we', 'count', 'the', 'bridges'], ['one', 'by', 'one', 'home'],
        ['past', 'the', 'midnight', 'docks'], ['hold', 'the', 'line', 'tight'],
        ['streetlights', 'bloom', 'slow', 'now'], ['carry', 'us', 'over', 'tonight'],
      ], 4.6, 0.9),
    },
    {
      title: 'Cider Loop', artist: 'Fathom', album: 'Night Drives', trackId: 'cider-loop',
      duration: 192, art: svgArt('#7c3aed', '#312e81', 'C'),
      lyrics: makeLyric([
        ['warm', 'cider', 'on', 'the', 'go'], ['lanterns', 'flicker', 'down', 'the', 'row'],
        ['the', 'town', 'hums', 'low', 'at', 'four'], ['every', 'window', 'glows', 'a', 'door'],
        ['steam', 'rises', 'off', 'the', 'street'], ['boots', 'tap', 'to', 'something', 'sweet'],
        ['the', 'night', 'keeps', 'its', 'shape'], ['while', 'we', 'are', 'in', 'the', 'tape'],
      ], 4.8, 0.85),
    },
    {
      title: 'Vantage Point', artist: 'Fathom', album: 'Night Drives', trackId: 'vantage-point',
      duration: 168, art: svgArt('#b45309', '#451a03', 'V'),
      lyrics: makeLyric([
        ['the', 'city', 'holds', 'its', 'light'], ['a', 'long', 'slow', 'pulse', 'at', 'night'],
        ['we', 'read', 'the', 'rooftop', 'signs'], ['map', 'of', 'where', 'we', 'end', 'up', 'nine'],
        ['from', 'up', 'here', 'nothing', 'blinks'], ['the', 'harbor', 'breathes', 'in', 'shinys'],
        ['keep', 'the', 'horizon', 'in', 'frame'], ['we', 'made', 'it', 'to', 'the', 'lane'],
      ], 4.7, 0.8),
    },
  ];

  /* ---------- synced media (the page's real Web-Audio song, when started) ---------- */
  var synced = null;             /* { playing, pos, variant, levels, first } */
  var syncedLyricVariant = -1;
  var syncedPosRev = 0;

  /* ---------- media simulation (used until the page's real audio takes over) ---------- */
  var media = {
    i: 0, playing: true, pos: 42, rate: 1,
    lyricsVer: 0, lyricsSentFor: -1,
    shuffle: false, repeat: 'none', lastPoll: Date.now(),
  };
  function mediaTick() {
    var dt = (Date.now() - media.lastPoll) / 1000;
    media.lastPoll = Date.now();
    if (media.playing) {
      media.pos += dt * media.rate;
      var tr = TRACKS[media.i];
      if (media.pos >= tr.duration) {
        media.i = media.shuffle ? (media.i + 1 + Math.floor(Math.random() * (TRACKS.length - 1))) % TRACKS.length : (media.i + 1) % TRACKS.length;
        media.pos = 0;
        media.lyricsVer++;
      }
    }
  }
  function mediaState() {
    mediaTick();
    var tr = TRACKS[media.i];
    var res = {
      isPlaying: media.playing, duration: tr.duration, playbackRate: media.rate,
      title: tr.title, artist: tr.artist, album: tr.album,
      artworkUrl: tr.art, trackId: tr.trackId,
      currentTime: media.pos, posRev: media.lyricsVer, posFrozen: false,
      lyricsVersion: media.lyricsVer,
    };
    if (media.lyricsSentFor !== media.i) {
      media.lyricsSentFor = media.i;
      res.lyrics = { lines: tr.lyrics, unsynced: false };
    }
    return res;
  }

  /* ---------- phone simulation ---------- */
  var phone = {
    battery: 72, charging: false, missed: 1, ringer: 'sound', dnd: false,
    call: null, smsNew: 1,
  };
  var SMS_THREADS = [
    { tid: 't1', name: 'Vantage', addr: '+1 ••• 4821', snip: 'Ship the glass demo tonight?', out: false, unread: 1 },
    { tid: 't2', name: 'Mira', addr: '+1 ••• 9034', snip: 'sent the renders — tell me when you see them', out: false, unread: 2 },
    { tid: 't3', name: 'Bank', addr: '877-205-2205', snip: 'Your statement for Dec is ready', out: false, unread: 0 },
  ];
  var SMS_MSGS = {
    t1: [
      { who: 'in', text: 'hey, are we doing the glass pass today?', t: NOW - 5400000 },
      { who: 'out', text: 'yes — island.css + notchglass.js, then the demo site', t: NOW - 5100000 },
      { who: 'in', text: 'Ship the glass demo tonight?', t: NOW - 300000 },
    ],
    t2: [
      { who: 'in', text: 'sent the renders — tell me when you see them', t: NOW - 8000000 },
      { who: 'in', text: 'also check the word-sync timing on track 2', t: NOW - 2000000 },
    ],
    t3: [
      { who: 'in', text: 'Your statement for Dec is ready to view.', t: NOW - 86400000 },
    ],
  };

  /* ---------- todos / water / shelf / launcher / clips / dday ---------- */
  function dateStr(offsetDays) {
    var d = new Date(NOW + offsetDays * 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  var TODOS = [
    { id: 't1', text: 'Ship the glass demo', done: true, due: null, dueDate: null },
    { id: 't2', text: 'Answer Vantage', done: false, due: '14:30', dueDate: null },
    { id: 't3', text: 'Review v3.1 beta notes', done: false, due: '17:00', dueDate: null },
    { id: 't4', text: 'Push community manifest', done: false, due: null, dueDate: dateStr(1) },
  ];
  var WATER_GOAL = 3000, WATER_TODAY = 2250;
  var SHELF = ['C:\\Users\\you\\Desktop\\demo-ui.png', 'C:\\Users\\you\\Downloads\\notch-glass.mp4', 'C:\\Users\\you\\Documents\\v3.1-notes.md'];
  var CLIPS = [
    { id: 'c1', text: 'https://github.com/Flirty_BananaMilk/dalu — island.css', t: NOW - 180000 },
    { id: 'c2', text: 'cubic-bezier(0.34, 1.56, 0.64, 1)', t: NOW - 900000 },
    { id: 'c3', text: 'npm run build && netlify deploy', t: NOW - 3600000 },
  ];
  var LAUNCHER = [
    { id: 'l1', name: 'Figma', target: 'figma.desktop', icon: null },
    { id: 'l2', name: 'Chrome', target: 'chrome.exe', icon: null },
    { id: 'l3', name: 'VS Code', target: 'code.exe', icon: null },
    { id: 'l4', name: 'Notepad', target: 'notepad.exe', icon: null },
    { id: 'l5', name: 'Terminal', target: 'wt.exe', icon: null },
    { id: 'l6', name: 'Spotify', target: 'spotify.exe', icon: null },
  ];
  var DDAY = [
    { id: 'd1', name: 'Ship glass demo', date: dateStr(1), done: false, cal: false },
    { id: 'd2', name: 'v3.1 release', date: dateStr(9), done: false, cal: false },
    { id: 'd3', name: 'Community manifest review', date: dateStr(3), done: false, cal: false },
  ];
  function calEvents() {
    function ts(offsetDays, h, m) {
      var d = new Date(NOW + offsetDays * 86400000);
      d.setHours(h, m, 0, 0);
      return Math.round(d.getTime() / 1000);
    }
    return [
      { title: 'Design review — glass pass', start: ts(0, 14, 30), end: ts(0, 15, 30), location: 'Microsoft Teams' },
      { title: 'Answer Vantage', start: ts(0, 15, 0), end: ts(0, 15, 30), location: '' },
      { title: 'v3.1 beta notes', start: ts(0, 17, 0), end: ts(0, 17, 45), location: 'Linear' },
      { title: 'Ship the glass demo', start: ts(1, 12, 0), end: ts(1, 13, 0), location: 'GitHub' },
      { title: 'Community manifest review', start: ts(3, 18, 0), end: ts(3, 19, 0), location: '' },
      { title: 'v3.1 release', start: ts(9, 10, 0), end: ts(9, 10, 30), location: 'GitHub' },
    ];
  }
  var PLUGINS = [
    {
      id: 'glass-studio', name: 'Glass Studio', icon: null,
      actions: [{ id: 'snap', name: 'Snap desktop' }, { id: 'refr', name: 'Reframe' }, { id: 'export', name: 'Export .png' }],
    },
    {
      id: 'cider-sync', name: 'Cider Sync', icon: null,
      actions: [{ id: 'queue', name: 'Queue next' }, { id: 'lyr', name: 'Fetch lyrics' }, { id: 'share', name: 'Share' }],
    },
    {
      id: 'remote', name: 'Remote', icon: null,
      actions: [{ id: 'pair', name: 'Pair device' }, { id: 'screen', name: 'Cast screen' }, { id: 'snap', name: 'Snap window' }],
    },
  ];

  /* ---------- system ---------- */
  var sys = {
    volume: { percent: 64, muted: false },
    brightness: { percent: 80 },
    battery: { percent: 84, ac: true },
    wifi: { on: true, name: 'FLY-FS' },
    bluetooth: { on: true },
    mic: { muted: false },
  };
  var perf = { cpu: 23, mem: { percent: 58 }, net: { down: 12.4, up: 1.9 }, gpu: 14 };
  function perfTick() {
    perf.cpu = Math.max(3, Math.min(97, perf.cpu + (Math.random() * 14 - 7)));
    perf.mem.percent = Math.max(8, Math.min(95, perf.mem.percent + (Math.random() * 4 - 2)));
    perf.net.down = Math.max(0.1, Math.min(940, perf.net.down * (0.8 + Math.random() * 0.5)));
    perf.net.up = Math.max(0.05, Math.min(90, perf.net.up * (0.8 + Math.random() * 0.5)));
    perf.gpu = Math.max(2, Math.min(90, perf.gpu + (Math.random() * 10 - 5)));
  }
  var WEATHER = {
    status: 'ok', city: 'Seoul', stale: false, where: 'city',
    weather: {
      temp: 2, icon: 'moon', key: 'clear', feels: 0,
      updated: Math.round(NOW / 1000) - 240,
      air: { grade: 2, pm25: 31, pm10: 48, source: 'model', provider: 'aeronet' },
      days: [
        { date: dateStr(0), icon: 'moon', hi: 2, lo: -6 },
        { date: dateStr(1), icon: 'snow', hi: 0, lo: -8 },
        { date: dateStr(2), icon: 'cloudsun', hi: 4, lo: -4 },
        { date: dateStr(3), icon: 'clear', hi: 6, lo: -2 },
        { date: dateStr(4), icon: 'rain', hi: 8, lo: 2 },
      ],
    },
  };
  var WIFI = { items: [
    { ssid: 'FLY-FS', pw: false, connected: true },
    { ssid: 'FLY-5G', pw: true, connected: false },
    { ssid: 'CoffeeShop-Guest', pw: false, connected: false },
    { ssid: 'NETFLIX', pw: true, connected: false },
  ] };
  var BT = { items: [
    { address: 'AA:BB:CC:11', name: 'Galaxy Buds3 Pro', connected: true, battery: { l: 86, r: 74, c: 40 } },
    { address: 'AA:BB:CC:22', name: 'Galaxy S25', connected: false, battery: 57 },
  ] };

  /* ---------- the API object the island calls ---------- */
  var API = {
    load_data: function () {
      return Promise.resolve({
        settings: {
          lang: 'en', lyricsOn: true, clock24: true, compactClock: false,
          satellite: 'full', glassNotch: 'controls', glassStrength: 100, glassClear: 50,
          linkOn: false, linkBt: true, phoneNotify: true, clipboardOn: true,
          weatherCity: 'Seoul', weatherLat: 37.5665, weatherLon: 126.978,
          focusDnd: true, todoRemind: true,
        },
        pomo: { focusMin: 25, breakMin: 5, doneToday: 2, doneDate: dateStr(0) },
        water: { enabled: true, bottleMl: 250, goalMl: WATER_GOAL, startHour: 9, endHour: 21, intervalMin: 60, log: { date: dateStr(0), entries: Array.from({ length: 9 }, function (_, k) { return { t: NOW - (9 - k) * 2400000, ml: 250 }; }) } },
        todos: TODOS,
        shelf: SHELF.slice(0, 3),
        timer: { minutes: 25, mode: 'timer' },
      });
    },
    save_data: function () { return Promise.resolve({ status: 'ok' }); },

    /* media */
    get_state: function () {
      if (synced) {
        var tr2 = TRACKS[synced.variant] || TRACKS[0];
        syncedPosRev++;
        var r2 = {
          isPlaying: synced.playing, duration: tr2.duration, playbackRate: 1,
          title: tr2.title, artist: tr2.artist, album: tr2.album,
          artworkUrl: tr2.art, trackId: tr2.trackId,
          currentTime: synced.pos, posRev: syncedPosRev, posFrozen: false,
          lyricsVersion: synced.variant,
        };
        if (syncedLyricVariant !== synced.variant) {
          syncedLyricVariant = synced.variant;
          r2.lyrics = { lines: tr2.lyrics, unsynced: false };
        }
        return Promise.resolve(r2);
      }
      return Promise.resolve(mediaState());
    },
    media_action: function (action, arg) {
      if (synced) {   /* the page's real audio is the source of truth — forward the command */
        window.parent.postMessage({ src: 'dalu-media', action: action, arg: arg }, '*');
        return Promise.resolve({ status: 'ok' });
      }
      if (synced) {   /* the page's real audio is the source of truth — forward the command */
        window.parent.postMessage({ src: 'dalu-media', action: action, arg: arg }, '*');
        return Promise.resolve({ status: 'ok' });
      }
      switch (action) {
        case 'toggle': media.playing = !media.playing; break;
        case 'next': media.i = (media.i + 1) % TRACKS.length; media.pos = 0; media.lyricsVer++; media.lyricsSentFor = -1; break;
        case 'prev': if (media.pos > 3) media.pos = 0; else { media.i = (media.i + TRACKS.length - 1) % TRACKS.length; media.pos = 0; media.lyricsVer++; media.lyricsSentFor = -1; } break;
        case 'seek': media.pos = Math.max(0, Math.min(TRACKS[media.i].duration, Number(arg) || 0)); break;
        case 'shuffle': media.shuffle = !media.shuffle; break;
        case 'repeat': media.repeat = media.repeat === 'none' ? 'all' : media.repeat === 'all' ? 'one' : 'none'; break;
        default: break;
      }
      return Promise.resolve({ status: 'ok' });
    },
    set_source: function () { return Promise.resolve({ status: 'ok' }); },
    get_levels: function () {
      if (synced && synced.playing && synced.levels) return Promise.resolve({ available: true, levels: synced.levels });
      return Promise.resolve({ available: false, levels: [] });
    },

    /* system */
    sys_get: function () { return Promise.resolve(sys); },
    sys_do: function (action, value) {
      if (action === 'volume') { sys.volume = { percent: Math.round(value * 100) > 100 ? value : Math.round((value <= 1 ? value * 100 : value)), muted: false }; return Promise.resolve({ status: 'ok' }); }
      if (action === 'brightness') { sys.brightness = { percent: value <= 1 ? Math.round(value * 100) : Math.round(value) }; return Promise.resolve({ status: 'ok' }); }
      if (action === 'wifi') { sys.wifi = { on: !!value, name: value ? 'FLY-FS' : '' }; return Promise.resolve({ status: 'ok' }); }
      if (action === 'bluetooth') { sys.bluetooth = { on: !!value }; return Promise.resolve({ status: 'ok' }); }
      if (action === 'mic') { sys.mic = { muted: !!value }; return Promise.resolve({ status: 'ok' }); }
      return Promise.resolve({ status: 'ok' });
    },
    power_do: function () { showToastSafe('Power action (demo — nothing happened)'); return Promise.resolve({ status: 'ok' }); },
    wifi_scan: function () { return Promise.resolve(WIFI); },
    wifi_connect: function (ssid) { sys.wifi = { on: true, name: ssid }; return Promise.resolve({ status: 'ok' }); },
    bt_devices: function () { return Promise.resolve(BT); },
    bt_connect: function () { return Promise.resolve({ status: 'ok' }); },
    buds_set_mode: function () { return Promise.resolve({ status: 'ok' }); },

    /* performance + weather */
    perf_get: function () { perfTick(); return Promise.resolve(perf); },
    weather_get: function () { return Promise.resolve(WEATHER); },

    /* clipboard */
    clip_list: function () { return Promise.resolve({ enabled: true, items: CLIPS }); },
    clip_use: function () { return Promise.resolve({ status: 'ok' }); },
    clip_delete: function (id) { CLIPS = CLIPS.filter(function (c) { return c.id !== id; }); return Promise.resolve({ status: 'ok' }); },
    clip_clear: function () { CLIPS = []; return Promise.resolve({ status: 'ok' }); },

    /* calendar + dday */
    calendar_get: function () { return Promise.resolve({ events: calEvents() }); },
    calendar_range: function (sec, days) {
      var from = sec * 1000, to = from + days * 86400000;
      var evs = calEvents().filter(function (e) { return e.end * 1000 >= from && e.start * 1000 < to; });
      return Promise.resolve({ events: evs });
    },
    dday_get: function () { return Promise.resolve({ items: DDAY }); },
    dday_set: function (items) { DDAY = items || []; return Promise.resolve({ status: 'ok' }); },

    /* launcher */
    launcher_get: function () { return Promise.resolve({ items: LAUNCHER }); },
    launcher_run: function () { showToastSafe('Shortcut opened (demo)'); return Promise.resolve({ status: 'ok' }); },

    /* plugins */
    plugins_list: function () { return Promise.resolve(PLUGINS); },
    plugin_states: function () { return Promise.resolve({}); },
    plugin_status: function () { return Promise.resolve('Ready'); },
    plugin_run: function () { return Promise.resolve({ status: 'ok' }); },

    /* mixer */
    mixer_get: function () { return Promise.resolve({ master: { volume: sys.volume.muted ? 0 : sys.volume.percent / 100, muted: sys.volume.muted } }); },
    mixer_set: function (id, v, m) { if (id === 'master') { sys.volume = { percent: v == null ? sys.volume.percent : Math.round(v * 100), muted: m == null ? sys.volume.muted : !!m }; } return Promise.resolve({ status: 'ok' }); },
    mixer_step: function (d) { sys.volume.percent = Math.max(0, Math.min(100, sys.volume.percent + Math.round(d * 100))); sys.volume.muted = false; return Promise.resolve(sys.volume.percent / 100); },
    mixer_apps: function () { return Promise.resolve({ items: [] }); },
    mixer_app_set: function () { return Promise.resolve({ status: 'ok' }); },

    /* phone */
    phone_status: function () {
      return Promise.resolve({
        state: 'ok', battery: phone.battery, charging: phone.charging,
        missed: phone.missed, ringer: phone.ringer, dnd: phone.dnd,
        call: phone.call, callAudio: null, callRec: null, pc: null,
      });
    },
    phone_sms_threads: function () { return Promise.resolve({ ok: true, threads: SMS_THREADS }); },
    phone_sms_messages: function (tid) {
      return Promise.resolve({ ok: true, threads: SMS_THREADS, addr: '', name: '', messages: SMS_MSGS[tid] || [] });
    },
    phone_sms_send: function () { return Promise.resolve({ ok: true }); },
    phone_set_ringer: function (v) { phone.ringer = v; return Promise.resolve({ status: 'ok' }); },
    phone_set_dnd: function (v) { phone.dnd = !!v; return Promise.resolve({ status: 'ok' }); },
    phone_call_answer: function () {
      if (phone.call && phone.call.state === 'incoming') phone.call = { state: 'active', incoming: false, number: phone.call.number, name: phone.call.name };
      return Promise.resolve({ status: 'ok' });
    },
    phone_call_end: function () { phone.call = null; return Promise.resolve({ status: 'ok' }); },
    phone_ack_missed: function () { phone.missed = 0; return Promise.resolve({ status: 'ok' }); },
    phone_notify_snooze: function () { return Promise.resolve({ status: 'ok' }); },
    phone_notify_app_set: function () { return Promise.resolve({ status: 'ok' }); },
    phone_dial: function () { showToastSafe('Dialing (demo)'); return Promise.resolve({ status: 'ok' }); },
    phone_dial_clip: function () { return Promise.resolve({ status: 'ok' }); },
    phone_call_route: function () { return Promise.resolve({ status: 'ok' }); },
    phone_call_record: function () { return Promise.resolve({ status: 'ok' }); },
    phone_call_dtmf: function () { return Promise.resolve({ status: 'ok' }); },
    phone_call_audio: function () { return Promise.resolve({ status: 'ok' }); },
    phone_media_list: function () { return Promise.resolve({ ok: true, items: [] }); },
    phone_media_pull: function () { return Promise.resolve({ status: 'ok' }); },
    phone_send_files: function () { return Promise.resolve({ status: 'ok' }); },
    phone_pick_files: function () { return Promise.resolve(null); },
    phone_file_open: function () { return Promise.resolve({ status: 'ok' }); },
    phone_file_cancel: function () { return Promise.resolve({ status: 'ok' }); },
    phone_screen_open: function () { return Promise.resolve({ status: 'ok' }); },
    phone_contacts: function () { return Promise.resolve({ items: [] }); },

    /* shelf files — the island iterates the response as an ARRAY of {path, size, exists, name, kind} */
    file_info: function (paths) {
      return Promise.resolve((paths || []).map(function (p) {
        var n = p.split('\\').pop();
        var kind = /\.(png|jpe?g|gif|webp|bmp)$/i.test(n) ? 'image' : /\.(mp4|mov|webm)$/i.test(n) ? 'video' : /\.(md|txt|pdf)$/i.test(n) ? 'doc' : 'file';
        return { path: p, name: n, size: 1048576 + Math.floor(Math.random() * 9e6), exists: true, kind: kind };
      }));
    },
    get_thumbs: function (paths) {
      var out = {};
      (paths || []).forEach(function (p, i) { out[p] = svgArt(['#2d8cff', '#4da3ff', '#5a3ad0'][i % 3], ['#0f172a', '#111827', '#312e81'][i % 3], (p.split('\\').pop() || '?').charAt(0).toUpperCase()); });
      return Promise.resolve(out);
    },
    pick_files: function () { return Promise.resolve(null); },
    start_file_drag: function () { return Promise.resolve(null); },
    open_path: function () { return Promise.resolve({ status: 'ok' }); },

    /* misc no-ops (guarded by the island code) */
    open_settings: function () { showToastSafe('Settings live in the app — this is the demo'); return Promise.resolve({ status: 'ok' }); },
    open_update_page: function () { return Promise.resolve({ status: 'ok' }); },
    start_update: function () { return Promise.resolve({ status: 'none' }); },
    open_notification_center: function () { return Promise.resolve({ status: 'ok' }); },
    meeting_open: function () { showToastSafe('Joining meeting (demo)'); return Promise.resolve({ status: 'ok' }); },
    screen_open: function () { return Promise.resolve({ status: 'ok' }); },
    screen_get: function () { return Promise.resolve(null); },
    screen_set: function () { return Promise.resolve({ status: 'ok' }); },
    miccam_mute: function () { return Promise.resolve({ status: 'ok' }); },
    list_call_mics: function () { return Promise.resolve({ items: [] }); },
    set_call_mic: function () { return Promise.resolve({ status: 'ok' }); },
    link_reply: function () { return Promise.resolve({ status: 'ok' }); },
    link_notif_act: function () { return Promise.resolve({ status: 'ok' }); },
    link_find: function () { return Promise.resolve({ status: 'ok' }); },
    chime: function () { return Promise.resolve({ status: 'ok' }); },
    ui_slow: function () { return Promise.resolve({ status: 'ok' }); },
    dnd_set: function () { return Promise.resolve({ status: 'ok' }); },
    toggle_click_through: function () { return Promise.resolve({ status: 'ok' }); },
    collapse_window: function () { return Promise.resolve({ status: 'ok' }); },
    resize_window: function () { return Promise.resolve({ status: 'ok' }); },
    expand_window: function () { return Promise.resolve({ status: 'ok' }); },
    close_app: function () { showToastSafe('This is a website demo — the notch stays open'); },
  };

  function showToastSafe(msg) { try { if (typeof showToast === 'function') showToast(msg); } catch (e) { /* not ready yet */ } }

  /* ============================================================
     Scroll-story stages: the landing page sends 'story' as each
     feature section comes into view. Each stage demos itself on
     the REAL island without pinning it. Scrolling back up re-fires
     the earlier stage, so the demos reverse naturally.
     ============================================================ */
  var flashT = null, storyCallT1 = null, storyCallT2 = null;

  function flashExpand() {
    try {
      isExpanded = true;
      if (typeof updateView === 'function') updateView();
      clearTimeout(flashT);
      flashT = setTimeout(function () {
        try { if (!isPinned) { isExpanded = false; updateView(); } } catch (e) {}
      }, 4500);
    } catch (e) { /* island not booted yet */ }
  }

  function storyStage(stage) {
    clearTimeout(storyCallT1); clearTimeout(storyCallT2);
    try {
      switch (stage) {
        case 'music':
          try { setPage('music'); } catch (e) {}
          flashExpand();
          break;
        case 'focus':
          try { setPage('pomo'); } catch (e) {}
          try {
            if (typeof pomoStartPause === 'function') {
              var running = (typeof pomoRun !== 'undefined' && pomoRun) || (typeof pomo !== 'undefined' && pomo && pomo.running);
              if (!running) pomoStartPause();
            }
          } catch (e) {}
          flashExpand();
          break;
        case 'todo':
          try { setPage('todo'); } catch (e) {}
          flashExpand();
          break;
        case 'shelf':
          try { setPage('shelf'); } catch (e) {}
          flashExpand();
          break;
        case 'sys':
          try { setPage('sys'); } catch (e) {}
          flashExpand();
          break;
        case 'calls':
          try { setPage('phone'); } catch (e) {}
          flashExpand();
          phone.call = { state: 'incoming', incoming: true, number: '+1 ••• 4821', name: 'Vantage' };
          phone.missed = 0;
          try { phoneLoad(); } catch (e) {}
          storyCallT1 = setTimeout(function () {
            phone.call = { state: 'active', incoming: false, number: '+1 ••• 4821', name: 'Vantage' };
            try { phoneLoad(); } catch (e) {}
          }, 2200);
          storyCallT2 = setTimeout(function () {
            phone.call = null;
            try { phoneLoad(); } catch (e) {}
          }, 7000);
          break;
        case 'notify':
          try { setPage('music'); } catch (e) {}
          flashExpand();
          setTimeout(function () { showToastSafe('Caps Lock on'); }, 400);
          setTimeout(function () { showToastSafe('Battery 84% · charging'); }, 1600);
          setTimeout(function () { showToastSafe('Task due — Answer Vantage · 14:30'); }, 3000);
          break;
        case 'glass':
          try { store.settings.glassNotch = 'full'; applyPrefs(); setPage('music'); } catch (e) {}
          flashExpand();
          break;
        case 'slim':
          try { store.settings.slimNotch = true; applyPrefs(); } catch (e) {}
          break;
        case 'idle':
        default:
          try {
            store.settings.slimNotch = false; store.settings.glassNotch = 'controls'; applyPrefs();
            var isl = document.getElementById('island');
            if (isl) { isl.style.position = ''; isl.style.top = ''; isl.style.left = ''; isl.style.transform = ''; isl.style.zIndex = ''; }
            phone.call = null;
            try { phoneLoad(); } catch (e) {}
            if (!isPinned) { isExpanded = false; updateView(); }
          } catch (e) {}
          break;
      }
    } catch (e) { /* island not booted yet */ }
  }

  /* hand the real API to the island (replaces the placeholder that made tauri_bridge.js stand aside) */
  window.pywebview.api = API;

  /* ============================================================
     Controls from the landing page (postMessage { src:'notchsite' })
     The island's classic scripts share the global scope, so their
     top-level functions/lets (setPage, store, applyPrefs, …) are
     reachable from here once loaded.
     ============================================================ */
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.src !== 'notchsite') return;
    try {
      switch (d.cmd) {
        case 'media-sync':
          /* the page's real song is now the source of truth for media state + levels */
          synced = { playing: !!d.playing, pos: Number(d.pos) || 0, variant: Number(d.variant) || 0, levels: d.levels || null };
          if (d.first && typeof setPage === 'function') { try { setPage('music'); } catch (e) {} }
          break;
        case 'story':
          storyStage(d.stage || 'idle');
          break;
        case 'flash':
          if (d.page) { try { setPage(d.page); } catch (e) {} }
          flashExpand();
          break;
        case 'open':
          /* user-initiated: open the page AND keep it open (pin) until they unpin */
          if (d.page) { try { setPage(d.page); } catch (e) {} }
          try { if (typeof isPinned !== 'undefined' && !isPinned && typeof togglePin === 'function') togglePin(); } catch (e) {}
          break;
        case 'unpin':
          try { if (typeof isPinned !== 'undefined' && isPinned && typeof togglePin === 'function') togglePin(); } catch (e) { /* not ready */ }
          break;
        case 'play':
          if (typeof mediaAct === 'function') mediaAct('toggle');
          break;
        case 'seek':
          if (typeof seekTo === 'function') seekTo(Number(d.pos) || 0);
          break;
        case 'track':
          if (typeof mediaAct === 'function') mediaAct('next');
          break;
        case 'glass':
          if (typeof store !== 'undefined') {
            store.settings.glassNotch = d.on ? 'full' : 'off';
            if (typeof applyPrefs === 'function') applyPrefs();
            if (typeof updateView === 'function') updateView();
          }
          break;
        case 'slim':
          if (typeof store !== 'undefined') {
            store.settings.slimNotch = !!d.on;
            if (typeof applyPrefs === 'function') applyPrefs();
            if (typeof updateView === 'function') updateView();
          }
          break;
        case 'move': {
          var isl = document.getElementById('island');
          if (isl) {
            isl.style.position = 'fixed';
            isl.style.top = '0';
            isl.style.left = (d.x || 50) + '%';
            isl.style.transform = 'translateX(-50%)';
            isl.style.zIndex = '5';
          }
          break;
        }
        case 'home': {
          var isl2 = document.getElementById('island');
          if (isl2) { isl2.style.position = ''; isl2.style.top = ''; isl2.style.left = ''; isl2.style.transform = ''; isl2.style.zIndex = ''; }
          break;
        }
        case 'call':
          if (d.phase === 'incoming') {
            phone.call = { state: 'incoming', incoming: true, number: '+1 ••• 4821', name: 'Vantage' };
            phone.missed = 0;
            pagePhone();
          } else if (d.phase === 'active') {
            phone.call = { state: 'active', incoming: false, number: '+1 ••• 4821', name: 'Vantage' };
          } else phone.call = null;
          break;
        case 'peek':
          showToastSafe(d.title || '…');
          break;
      }
      if (d.ready !== undefined && window.parent) window.parent.postMessage({ src: 'dalu', type: d.ready ? 'ready' : 'state', s: document.getElementById('island') ? document.getElementById('island').getAttribute('data-s') : null }, '*');
    } catch (err) { console.error('[site_bridge] control failed:', err); }
  });

  function pagePhone() {
    try { if (typeof setPage === 'function') setPage('phone'); } catch (e) { /* not ready */ }
  }
  setInterval(function () { try { if (typeof pollNow === 'function') pollNow(); } catch (e) { /* not ready */ } }, 4000);
})();
