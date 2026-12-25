import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { open, flash, unpin, glass, slim, move, home, call, peek, story, setIframe, whenReady } from './bus.js';
import { startSong } from './song.js';
import { COPY, NEWS, NUMBERED, PAGES, TRACKS } from './data.js';

gsap.registerPlugin(ScrollTrigger);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sioList = [];   /* scroll-story observers, cleaned up on unmount */

/* ============================================================
   The REAL Dalu island, running in a fixed full-width iframe
   (public/dalu/island.html — the exact files from the app).
   The iframe document is pointer-events:none everywhere except
   the island itself, so page content behind it stays clickable.
   ============================================================ */
function NotchFrame() {
  const ref = useRef(null);
  useEffect(() => { setIframe(ref.current); }, []);
  return (
    <div className="nframe" aria-hidden="false">
      <iframe
        ref={ref}
        src={import.meta.env.BASE_URL + 'dalu/island.html'}
        title="Notch Bar — live interactive notch (real app UI)"
        allow="autoplay"
      />
    </div>
  );
}

function Eyebrow({ children }) {
  return <div className="eyebrow"><span className="tick">—</span> {children}</div>;
}

/* ============================================================
   TOP BAR — brand left, download right (above the live pill)
   ============================================================ */
function TopBar() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 60);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className={`topbar ${solid ? 'solid' : ''}`}>
      <a className="brand" href="#top">
        <span className="glyph" />
        <span className="name">Notch Bar</span>
      </a>
      <button className="dl" onClick={() => document.getElementById('get').scrollIntoView({ behavior: 'smooth' })}>
        Download for Windows
      </button>
    </div>
  );
}

/* ============================================================
   01 — HERO (night-sky band; the live pill sits on it)
   ============================================================ */
function Hero() {
  const c = COPY.hero;
  return (
    <section className="hero sky" id="top">
      <div className="container">
        <div className="head">
          <Eyebrow>{c.eyebrow}</Eyebrow>
          <h1>{c.h1a} <span className="alt">{c.h1b}</span></h1>
          <p className="lead">{c.lead}</p>
          <div className="ctas">
            <button className="btn primary" onClick={() => document.getElementById('get').scrollIntoView({ behavior: 'smooth' })}>{c.cta1}</button>
            <button className="btn ghost" onClick={() => open('music')}>Open the pill ↑</button>
            <button className="btn song" onClick={() => startSong()}>▶ Play the song · low volume</button>
          </div>
          <p className="song-note">The song starts on your first click, quietly — the notch’s lyrics follow the sound.</p>
          <div className="hint"><span className="arr">↑</span>{c.hint}</div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   02 — WHAT'S NEW
   ============================================================ */
function WhatsNew() {
  const c = COPY.new;
  return (
    <section className="sec" id="new" data-story="notify">
      <div className="container">
        <div className="sec-head">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead">{c.lead}</p>
        </div>
        <div className="newgrid">
          {NEWS.map((n, i) => (
            <article key={n.n} className={`ncard ${i === 0 ? 'wide' : ''} reveal`} onClick={() => open(n.page)}>
              <div className="n">{n.n}</div>
              <h3>{n.t}</h3>
              <p>{n.d}</p>
              <span className="ncard-cta">Open in the notch ↑</span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   03 — NUMBERED FEATURE SHOWCASE
   ============================================================ */
const NUM_STAGE = ['music', 'focus', 'todo', 'shelf', 'sys', 'calls'];
const NUM_PAGE  = ['music', 'pomo',  'todo', 'shelf', 'sys', 'phone'];
function Numbered() {
  const c = COPY.numbered;
  return (
    <section className="sec alt" id="ideas">
      <div className="container">
        <div className="sec-head">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead">{c.lead}</p>
        </div>
        {NUMBERED.map((f, i) => (
          <div className={`numrow ${i % 2 ? 'flip' : ''} reveal`} key={f.n} data-story={NUM_STAGE[i]}>
            <div className="no">{f.n}</div>
            <div className="mid">
              <h3>{f.t}</h3>
              <p>{f.d}</p>
              <button className="chip" style={{ marginTop: 16 }} onClick={() => open(NUM_PAGE[i])}>Open in the notch ↑</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ============================================================
   04 — PRODUCT PAGES (chips switch the live notch's page)
   ============================================================ */
function Pages() {
  const c = COPY.chapters;
  const [on, setOn] = useState(0);
  const PAGE_TABS = PAGES.slice(0, 10);
  return (
    <section className="sec" id="pages" data-story="idle">
      <div className="container">
        <div className="sec-head">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead">{c.lead}</p>
        </div>
        <div className="chips-row reveal">
          {PAGE_TABS.map((p, i) => (
            <button
              key={p.k}
              className={`chip ${i === on ? 'on' : ''}`}
              onClick={() => { setOn(i); open(p.k); }}
            >
              <span className="chip-ic">{p.icon}</span>{p.l}
            </button>
          ))}
        </div>
        <p className="chips-cap">
          {PAGE_TABS[on] ? `${PAGE_TABS[on].d} — the pill above is showing it now. Hover it, then roll the wheel to flip through the rest.` : ''}
        </p>
      </div>
    </section>
  );
}

/* ============================================================
   05 — MATERIAL: PLAIN BLACK vs LIQUID GLASS (live toggle)
   ============================================================ */
function Compare() {
  const c = COPY.compare;
  const [g, setG] = useState(false);
  return (
    <section className="sec alt" id="material" data-story="glass">
      <div className="container">
        <div className="sec-head center">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead" style={{ margin: '16px auto 0' }}>{c.lead}</p>
        </div>
        <div className="actions reveal" style={{ justifyContent: 'center' }}>
          <button className={`chip ${g ? 'on acc' : ''}`} onClick={() => { glass(true); setG(true); }}>Turn glass on in the live notch</button>
          <button className={`chip ${!g ? 'on' : ''}`} onClick={() => { glass(false); setG(false); }}>Back to plain black</button>
        </div>
        <p className="fine" style={{ textAlign: 'center', marginTop: 14 }}>
          The pill above this page is the real island — glass refracts whatever sits behind it.
        </p>
      </div>
    </section>
  );
}

/* ============================================================
   06 — DOTS: every page, one dot (legend + live opener)
   ============================================================ */
function Dots() {
  const c = COPY.dots;
  const all = PAGES;
  return (
    <section className="sec" id="dots" data-story="idle">
      <div className="container">
        <div className="sec-head">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead">{c.lead}</p>
        </div>
        <div className="legend reveal">
          <ul>
            {all.map(p => (
              <li key={p.k} onClick={() => open(p.k)} style={{ cursor: 'pointer' }}>
                <span className="ic">{p.icon}</span>
                <b>{p.l}</b>
                <span className="d">{p.d}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="fine" style={{ marginTop: 14 }}>Tap any row — it opens that page in the notch above.</p>
      </div>
    </section>
  );
}

/* ============================================================
   07 — POSITION / SLIM (moves the live notch)
   ============================================================ */
const STOPS = [
  { k: 'fl', l: 'Far left', x: 8 },
  { k: 'll', l: 'Left', x: 30 },
  { k: 'c', l: 'Center', x: 50 },
  { k: 'rr', l: 'Right', x: 70 },
  { k: 'fr', l: 'Far right', x: 92 },
];
function Position() {
  const c = COPY.pos;
  const [stop, setStop] = useState('c');
  const [slimy, setSlimy] = useState(false);

  useEffect(() => {
    const s = STOPS.find(x => x.k === stop);
    if (s) move(s.x);
  }, [stop]);
  useEffect(() => { slim(slimy); }, [slimy]);

  return (
    <section className="sec alt" id="position" data-story="slim">
      <div className="container">
        <div className="sec-head">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead">{c.lead}</p>
        </div>
        <div className="pospanel reveal" style={{ maxWidth: 640, margin: '0 auto' }}>
          <div className="group">
            <h4>Notch position</h4>
            <div className="row">
              {STOPS.map(s => (
                <button key={s.k} className={`chip ${stop === s.k ? 'on' : ''}`} onClick={() => setStop(s.k)}>{s.l}</button>
              ))}
            </div>
          </div>
          <div className="group">
            <h4>Behaviour</h4>
            <div className="row">
              <button className={`chip ${slimy ? 'on acc' : ''}`} onClick={() => setSlimy(v => !v)}>Slim mode</button>
              <button className="chip" onClick={() => { setStop('c'); setSlimy(false); home(); }}>Back to center</button>
            </div>
          </div>
          <p className="fine" style={{ marginTop: 14 }}>
            These controls move the <b>real</b> notch pinned above this page — {slimy ? 'it is in slim mode now.' : 'pick a stop and watch it travel.'}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   08 — PHONE LINK (simulated on the real phone page)
   ============================================================ */
function PhoneSec() {
  const c = COPY.phone;
  const [phase, setPhase] = useState(null);
  return (
    <section className="sec phone" id="phone" data-story="calls">
      <div className="container">
        <div className="sec-head">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead">{c.lead}</p>
        </div>
        <div className="phone-duo">
          <ul className="caps">
            <li><h3>Reply without picking it up.</h3><p>Notifications arrive in the pill. Type a reply and it lands on the phone, encrypted, over the link.</p></li>
            <li><h3>Take calls at the PC.</h3><p>Your Android rings on the pill. Answer over Bluetooth hands-free, or let the phone handle it.</p></li>
            <li><h3>Photos and files, both ways.</h3><p>Send a file from the shelf; pull a photo into your clipboard. A small progress bar keeps watch.</p></li>
          </ul>
          <div className="phone-demo reveal">
            <h4 style={{ fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--ink-2)', marginBottom: 12 }}>Try it</h4>
            <div className="row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="chip" onClick={() => { call('incoming'); setPhase('incoming'); }}>Incoming call</button>
              <button className={`chip ${phase === 'incoming' ? 'on' : ''}`} disabled={!phase} onClick={() => { call('active'); setPhase('active'); }}>Answer</button>
              <button className="chip" disabled={phase === null} onClick={() => { call('end'); setPhase(null); }}>End call</button>
            </div>
            <p className="fine" style={{ marginTop: 12 }}>
              {phase === 'incoming' ? 'Ringing on the phone page of the pill — hover the pill to answer.'
                : phase === 'active' ? 'On a call over the link. End it above.'
                : 'An Android call rings inside the notch, exactly as it would over the link.'}
            </p>
            <p className="fine">Optional, and off by default. Android 8 or newer. Data travels encrypted; nothing mirrors unless you connect a phone.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   09 — WORD-SYNCED LYRICS (scroll demo + open the real page)
   ============================================================ */
function LyricsSec() {
  const c = COPY.lyrics;
  const rootRef = useRef(null);
  const [lines] = useState(() => TRACKS[0].lyrics.slice(0, 3));

  useEffect(() => {
    if (reduced) {
      const el = rootRef.current;
      el && el.querySelectorAll('.w').forEach(w => w.classList.add('on'));
      return;
    }
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = rootRef.current;
        const r = el.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (window.innerHeight * 0.8 - r.top) / (r.height + window.innerHeight * 0.3)));
        const total = lines.reduce((a, l) => a + l.length, 0);
        const upto = Math.floor(p * total);
        el.querySelectorAll('.w').forEach((w, i) => {
          w.classList.toggle('on', i < upto);
          w.classList.toggle('now', i === upto - 1);
        });
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [lines, reduced]);

  return (
    <section className="sec lyricssec" id="lyrics" data-story="music">
      <div className="container" ref={rootRef}>
        <div className="sec-head">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead">{c.lead}</p>
        </div>
        <div className="lyr-lines">
          {lines.map((ln, i) => (
            <div className="lyr-line" key={i}>
              {ln.map((w, j) => <span key={j} className="w">{w}</span>)}
            </div>
          ))}
        </div>
        <button className="btn ghost" style={{ marginTop: 28 }} onClick={() => open('music')}>
          Open word-synced lyrics in the live notch ↑
        </button>
      </div>
    </section>
  );
}

/* ============================================================
   10 — SETTINGS SHOWCASE
   ============================================================ */
const SET_TABS = ['Notch', 'Sound', 'Phone link', 'Plugins', 'About'];
const SET_ROWS = {
  Notch: [
    { b: 'Appearance', s: 'Plain black, or liquid glass that refracts your desktop.', v: 'Pills · 5 stops' },
    { b: 'Hover delay', s: 'How long the mouse must rest before the pill opens.', v: '0 ms' },
    { b: 'Collapse delay', s: 'Grace period before the pill closes when you leave.', v: '850 ms' },
    { b: 'Compact mode', s: 'Narrower pill and smaller clock for dense taskbars.', v: 'Off' },
  ],
  Sound: [
    { b: 'Alert chimes', s: 'Soft system chimes for pomodoro, water and reminders.', v: 'On' },
    { b: 'Per-app volume', s: 'Hold the volume slider to mix individual apps.', v: 'On' },
    { b: 'Notification sounds', s: 'Right-click the pill to mute without closing things.', v: 'On' },
  ],
  'Phone link': [
    { b: 'Connect a phone', s: 'Pair over an encrypted link. Calls, texts and files.', v: 'Vantage' },
    { b: 'Notifications', s: 'Mirror phone notifications into the pill.', v: 'On' },
    { b: 'Media transfer', s: 'Send files to the phone, or pull photos in.', v: 'On' },
  ],
  Plugins: [
    { b: 'JSON plugins', s: 'Your own behaviours, written in plain JSON files.', v: '3 active' },
    { b: 'Hotkeys', s: 'Bind any key combo to a plugin action.', v: '—' },
  ],
  About: [
    { b: 'Version', s: 'Build and changelog for this install.', v: '3.1.0' },
    { b: 'Language', s: 'Korean, English, Simplified Chinese, Japanese.', v: 'English' },
    { b: 'Updates', s: 'Check for new versions at start and every 6 hours.', v: 'On' },
  ],
};
function SettingsSec() {
  const c = COPY.settings;
  const [tab, setTab] = useState('Notch');
  const [flags, setFlags] = useState({});
  return (
    <section className="sec settings" id="settings" data-story="sys">
      <div className="container">
        <div className="sec-head center">
          <Eyebrow>{c.label}</Eyebrow>
          <h2>{c.h}</h2>
          <p className="lead" style={{ margin: '16px auto 0' }}>{c.lead}</p>
        </div>
        <div className="win">
          <div className="titlebar">
            <div className="dots3"><i /><i /><i /></div>
            <span className="ttl">Notch Bar — Settings</span>
          </div>
          <div className="body">
            <nav className="nav2" aria-label="Settings categories">
              {SET_TABS.map(t => (
                <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>
              ))}
            </nav>
            <div className="pane">
              {SET_ROWS[tab].map(r => (
                <div className="setrow" key={r.b}>
                  <div className="lab"><b>{r.b}</b><span>{r.s}</span></div>
                  <span className="val">{r.v}</span>
                  <button
                    className={`tgl ${flags[`${tab}:${r.b}`] ? 'on' : ''}`}
                    aria-pressed={!!flags[`${tab}:${r.b}`]}
                    aria-label={r.b}
                    onClick={() => setFlags(f => ({ ...f, [`${tab}:${r.b}`]: !f[`${tab}:${r.b}`] }))}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   11 — DOWNLOAD
   ============================================================ */
function Download() {
  const c = COPY.download;
  return (
    <section className="sec get" id="get" data-story="idle">
      <div className="container">
        <div className="panel">
          <div className="l">
            <h2>{c.h}</h2>
            <p>{c.p}</p>
            <div className="ctas">
              <button className="btn accent">{c.cta1}</button>
              <button className="btn ghost">{c.cta2}</button>
            </div>
          </div>
          <div>
            <div className="facts">
              {c.facts.map(f => (
                <div className="fact" key={f.l}><span className="k">{f.l}</span><span className="v">{f.r}</span></div>
              ))}
            </div>
            <p className="note">{c.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================
   12 — FOOTER
   ============================================================ */
function Foot() {
  const c = COPY.footer;
  return (
    <footer className="foot">
      <div className="container">
        <div className="top">
          <a className="brand" href="#top" style={{ textDecoration: 'none' }}>
            <span className="glyph" style={{ width: 26, height: 11 }} />
            <span className="name" style={{ fontSize: 16, fontWeight: 600 }}>{c.brand || 'Notch Bar'}</span>
          </a>
          <nav className="links">
            {c.links.map(l => <a key={l} href="#">{l}</a>)}
          </nav>
        </div>
        <hr className="hairline" />
        <p className="legal" style={{ marginTop: 20 }}>{c.legal}</p>
      </div>
    </footer>
  );
}

/* ============================================================
   App
   ============================================================ */
export default function App() {
  useEffect(() => {
    /* scroll reveals */
    const io = new IntersectionObserver(
      es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));

    /* the demo song starts on the first user gesture (browser rule), at low volume,
       and streams its position + levels into the notch */
    const kick = () => { startSong(); window.removeEventListener('pointerdown', kick); window.removeEventListener('keydown', kick); };
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);

    /* SCROLL STORY — as each feature section crosses the viewport's middle band,
       the live pill demos that feature (no clicks, no auto-pinning). Scrolling
       back up re-fires the earlier section, so demos reverse naturally. */
    if (!reduced) {
      const sio = new IntersectionObserver(
        es => es.forEach(e => { if (e.isIntersecting) story(e.target.dataset.story); }),
        { rootMargin: '-42% 0px -42% 0px', threshold: 0 }
      );
      document.querySelectorAll('[data-story]').forEach(el => sio.observe(el));
      sioList.push(sio);
    }

    /* once the island has booted, settle it on the music page (flash, never pin) */
    whenReady(4500).then(() => flash('music'));  /* flash: opens briefly, NEVER pins */

    return () => {
      io.disconnect();
      sioList.forEach(s => s.disconnect());
      sioList.length = 0;
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };
  }, []);

  return (
    <div className="site">
      <NotchFrame />
      <TopBar />
      <main>
        <Hero />
        <WhatsNew />
        <Numbered />
        <Pages />
        <Compare />
        <Dots />
        <Position />
        <PhoneSec />
        <LyricsSec />
        <SettingsSec />
        <Download />
      </main>
      <Foot />
    </div>
  );
}
