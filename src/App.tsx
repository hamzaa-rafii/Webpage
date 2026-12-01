import './App.css';
import { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Route, Routes, useNavigate, useLocation } from 'react-router-dom';

function useTypewriter(words: string[], typeSpeed = 65, deleteSpeed = 35, pause = 1500) {
  const [text, setText] = useState('');
  const [index, setIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const word = words[index % words.length];
    let timeout: ReturnType<typeof setTimeout>;
    if (!deleting && text === word) {
      timeout = setTimeout(() => setDeleting(true), pause);
    } else if (deleting && text === '') {
      setDeleting(false);
      setIndex((p) => (p + 1) % words.length);
    } else {
      timeout = setTimeout(() => {
        setText(word.substring(0, deleting ? text.length - 1 : text.length + 1));
      }, deleting ? deleteSpeed : typeSpeed);
    }
    return () => clearTimeout(timeout);
  }, [text, deleting, index, words, typeSpeed, deleteSpeed, pause]);

  return text;
}

/* Golden dots that follow the cursor and fade out. */
function CursorTrail() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const pts: { x: number; y: number; age: number }[] = [];

    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener('resize', resize);
    const onMove = (e: MouseEvent) => pts.push({ x: e.clientX, y: e.clientY, age: 0 });
    window.addEventListener('mousemove', onMove);

    const rootStyle = getComputedStyle(document.documentElement);
    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const accent = rootStyle.getPropertyValue('--accent').trim() || '#e8b85a';
      for (let i = pts.length - 1; i >= 0; i--) {
        pts[i].age++;
        if (pts[i].age > 24) { pts.splice(i, 1); continue; }
        const life = 1 - pts[i].age / 24;
        ctx.globalAlpha = life * 0.5;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, life * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 998 }} aria-hidden="true" />;
}

/* Gradient-descent bowl or noisy loss curve — click to toggle. */
function HeroViz() {
  const ref = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<'descent' | 'loss'>('descent');
  const modeToggle = () => { modeRef.current = modeRef.current === 'descent' ? 'loss' : 'descent'; };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 340, H = 190;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.scale(dpr, dpr);

    const cx = W / 2, cy = H / 2;
    const a = 0.016, b = 0.045, step = 6;
    const ratio = Math.sqrt(a / b);
    const lr = 0.9, beta = 0.86;
    const starts = [{ x: 34, y: 26 }, { x: W - 34, y: 32 }, { x: 48, y: H - 24 }, { x: W - 44, y: H - 28 }];
    let si = 0, pt = { ...starts[si] }, vel = { x: 0, y: 0 };
    let path: { x: number; y: number }[] = [{ ...pt }];
    let holding = 0;

    const launchFrom = (x: number, y: number) => {
      pt = { x, y }; vel = { x: 0, y: 0 }; path = [{ ...pt }]; holding = 0;
    };
    // Desktop: mousemove redirects, click toggles
    const onMove = (e: MouseEvent) => {
      if (modeRef.current !== 'descent') return;
      const rect = canvas.getBoundingClientRect();
      launchFrom(e.clientX - rect.left, e.clientY - rect.top);
    };
    const onClick = () => { if (!('ontouchstart' in window)) modeToggle(); };
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('click', onClick);

    // Mobile: single tap → launch from point, double tap → toggle graph
    let lastTap = 0;
    let tapTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingX = 0, pendingY = 0;

    const onTouch = (e: TouchEvent) => {
      e.preventDefault();
      const touch = e.touches[0] || e.changedTouches[0];
      const rect = canvas.getBoundingClientRect();
      const x = touch.clientX - rect.left;
      const y = touch.clientY - rect.top;
      const now = Date.now();
      if (now - lastTap < 300) {
        if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; }
        modeToggle();
      } else {
        pendingX = x; pendingY = y;
        tapTimer = setTimeout(() => { launchFrom(pendingX, pendingY); tapTimer = null; }, 300);
      }
      lastTap = now;
    };
    canvas.addEventListener('touchstart', onTouch, { passive: false });

    const N = 80;
    const lossY = (i: number) => {
      const t = i / N;
      return Math.max(0.04, 0.88 * Math.exp(-4 * t) + 0.06 + Math.sin(i * 13.7) * 0.025 + Math.sin(i * 7.3) * 0.015);
    };
    let lossPts = 0, lossHold = 0;

    let prevMode = modeRef.current, acc = 0, raf = 0;
    const rootStyle = getComputedStyle(document.documentElement);

    const drawDescent = (accent: string, contour: string) => {
      ctx.strokeStyle = contour; ctx.globalAlpha = 0.3; ctx.lineWidth = 1;
      for (let k = 1; k <= 8; k++) {
        ctx.beginPath(); ctx.ellipse(cx, cy, k * 19, k * 19 * ratio, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 0.9; ctx.strokeStyle = accent; ctx.lineWidth = 1.5;
      ctx.beginPath();
      path.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.stroke();
      ctx.fillStyle = accent;
      path.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      const last = path[path.length - 1];
      ctx.beginPath(); ctx.arc(last.x, last.y, 3.5, 0, Math.PI * 2); ctx.fill();
    };

    const drawLoss = (accent: string, contour: string) => {
      const PL = 36, PB = 22, PR = 14, PT = 18, cW = W - PL - PR, cH = H - PT - PB;
      ctx.strokeStyle = contour; ctx.globalAlpha = 0.4; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PL, PT); ctx.lineTo(PL, H - PB); ctx.lineTo(W - PR, H - PB); ctx.stroke();
      ctx.globalAlpha = 0.25; ctx.lineWidth = 0.5;
      for (let i = 1; i <= 4; i++) { const x = PL + (i / 4) * cW; ctx.beginPath(); ctx.moveTo(x, H - PB); ctx.lineTo(x, H - PB + 4); ctx.stroke(); }
      ctx.fillStyle = contour; ctx.globalAlpha = 0.5; ctx.font = '10px "IBM Plex Sans", sans-serif';
      ctx.fillText('loss', PL + 4, PT + 10); ctx.fillText('epoch →', W - PR - 54, H - PB + 14);
      if (lossPts < 2) return;
      ctx.globalAlpha = 0.9; ctx.strokeStyle = accent; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < lossPts; i++) {
        const x = PL + (i / N) * cW, y = (H - PB) - lossY(i) * cH;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      const li = lossPts - 1, lx = PL + (li / N) * cW, ly = (H - PB) - lossY(li) * cH;
      ctx.fillStyle = accent; ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(lx, ly, 3.5, 0, Math.PI * 2); ctx.fill();
      if (lossPts >= N) {
        ctx.globalAlpha = Math.min(1, lossHold / 20);
        ctx.font = '11px "IBM Plex Sans", sans-serif'; ctx.fillStyle = accent;
        ctx.fillText('converged ✓', lx - 48, ly - 14);
      }
    };

    const tick = () => {
      const accent  = rootStyle.getPropertyValue('--accent').trim()         || '#e8b85a';
      const contour = rootStyle.getPropertyValue('--text-secondary').trim() || '#6b6250';
      if (modeRef.current !== prevMode) {
        if (modeRef.current === 'loss') { lossPts = 0; lossHold = 0; }
        prevMode = modeRef.current;
      }
      ctx.clearRect(0, 0, W, H);
      acc++;
      if (modeRef.current === 'descent') {
        if (acc % 4 === 0) {
          const dx = pt.x - cx, dy = pt.y - cy;
          if (Math.hypot(dx, dy) < 2 && Math.hypot(vel.x, vel.y) < 0.4) {
            if (++holding > 50) { si = (si + 1) % starts.length; launchFrom(starts[si].x, starts[si].y); }
          } else {
            vel.x = beta * vel.x - lr * step * 2 * a * dx;
            vel.y = beta * vel.y - lr * step * 2 * b * dy;
            pt = { x: pt.x + vel.x, y: pt.y + vel.y };
            path.push({ ...pt });
            if (path.length > 220) path.shift();
          }
        }
        drawDescent(accent, contour);
      } else {
        if (acc % 3 === 0) {
          if (lossPts < N) { lossPts++; } else { if (++lossHold > 120) { lossPts = 0; lossHold = 0; } }
        }
        drawLoss(accent, contour);
      }
      raf = requestAnimationFrame(tick);
    };

    tick();
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('touchstart', onTouch);
      if (tapTimer) clearTimeout(tapTimer);
    };
  }, []);

  return (
    <div className="hero-viz-wrap">
      <canvas ref={ref} className="hero-viz" aria-label="Interactive optimization visualization" />
      <p className="viz-hint viz-hint-desktop">hover to place initialization point · click for loss curve</p>
      <p className="viz-hint viz-hint-mobile">tap to place initialization point · double-tap for loss curve</p>
    </div>
  );
}

/* Flip card: front shows title, a one-line summary and optional tags; click flips to show bullet points and an optional link. */
function Card({ title, summary, points, tags, link }: {
  title: string;
  summary: string;
  points: string[];
  tags?: string[];
  link?: { label: string; href: string };
}) {
  const [phase, setPhase] = useState<'' | 'out' | 'in'>('');
  const [face, setFace] = useState<'front' | 'back'>('front');

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // ripple
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const span = document.createElement('span');
    span.className = 'ripple';
    span.style.left = `${e.clientX - rect.left}px`;
    span.style.top  = `${e.clientY - rect.top}px`;
    el.appendChild(span);
    span.addEventListener('animationend', () => span.remove());

    // flip
    setPhase('out');
    setTimeout(() => {
      setFace(f => f === 'front' ? 'back' : 'front');
      setPhase('in');
      setTimeout(() => setPhase(''), 220);
    }, 200);
  };

  return (
    <div className="card-outer">
      <div
        className={`card ${phase === 'out' ? 'flip-out' : phase === 'in' ? 'flip-in' : ''}`}
        onClick={handleClick}
      >
        <p className="role-title">
          {title.includes('—') ? (
            <>
              {title.split('—')[0].trim()}
              <span className="role-subtitle"> — {title.split('—')[1].trim()}</span>
            </>
          ) : title}
        </p>
        <p className="role-summary">{summary}</p>
        {face === 'front' && tags && (
          <div className="card-tags">
            {tags.map((t) => <span key={t} className="card-tag">{t}</span>)}
          </div>
        )}
        {face === 'back' && (
          <ul className="role-points">
            {points.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
        {face === 'back' && link && (
          <a className="inplace card-link" href={link.href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            {link.label} →
          </a>
        )}
        <p className="card-hint">
          {face === 'front' ? '(click for details)' : '(click to close)'}
        </p>
      </div>
    </div>
  );
}

/* One publication entry; my own name in the author list is highlighted. */
function Publication({ title, authors, venue, links }: {
  title: string;
  authors: string[];
  venue: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div className="pub-entry">
      <p className="pub-title">{title}</p>
      <p className="pub-authors">
        {authors.map((a, i) => (
          <span key={a}>
            {a === 'M. Hamza Rafi' ? <span className="pub-me">{a}</span> : a}
            {i < authors.length - 1 && ', '}
          </span>
        ))}
      </p>
      <p className="pub-venue">{venue}</p>
      <p className="pub-links">
        {links.map((l) => (
          <a key={l.label} className="inplace" href={l.href} target="_blank" rel="noreferrer">[{l.label}]</a>
        ))}
      </p>
    </div>
  );
}

/* One talk entry: title, optional subtitle/co-author note, event line, and links (slides, paper, ...). */
function Talk({ title, subtitle, note, event, links }: {
  title: string;
  subtitle?: string;
  note?: string;
  event: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div className="pub-entry">
      <p className="pub-title">{title}</p>
      {subtitle && <p className="talk-subtitle">{subtitle}</p>}
      {note && <p className="pub-authors">{note}</p>}
      <p className="pub-venue">{event}</p>
      <p className="pub-links">
        {links.map((l) => (
          <a key={l.label} className="inplace" href={l.href} target="_blank" rel="noreferrer">[{l.label}]</a>
        ))}
      </p>
    </div>
  );
}

/* Page-view counter via Abacus (no account, no script injection — plain JSON fetch). Hides itself on failure. */
function ViewCounter() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    fetch('https://abacus.jasoncameron.dev/hit/hamzaa-rafii-portfolio/views')
      .then((res) => res.json())
      .then((data) => setCount(data.value))
      .catch(() => {});
  }, []);

  if (count === null) return null;

  return (
    <div className="view-counter" aria-hidden="true">
      {count.toLocaleString()} views
    </div>
  );
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

function App() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const [page, setPage]   = useState('home');
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('theme-pref') || 'light');

  const tagline = useTypewriter([
    'first-order optimization.',
    'decision-making under uncertainty.',
    'robust and efficient AI.',
  ]);

  useEffect(() => {
    setPage(location.pathname.slice(1) || 'home');
  }, [location]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = () =>
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      localStorage.setItem('theme-pref', next);
      return next;
    });

  const openCV = () => window.open('CV.pdf', '_blank');
  const handleNavigation = (p: string) => navigate(`/${p}`);
  const handleNavigationHome = () => navigate('/');
  const isTopLayout = page !== 'home';

  return (
    <div className={`App ${isTopLayout ? 'top' : ''}`}>
      <div className="ambient-glow" aria-hidden="true" />
      <CursorTrail />
      <div className="corner-ornaments" aria-hidden="true">
        <span className="corner top-left" />
        <span className="corner top-right" />
        <span className="corner bottom-left" />
        <span className="corner bottom-right" />
      </div>

      <button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle color theme">
        {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
      </button>

      <div className="app-container">
        <div className={`transition-container ${isTopLayout ? 'top' : ''}`}>
          <div className={`me-container ${isTopLayout ? 'shrink' : ''}`}>
            <img className={`me ${isTopLayout ? 'shrink' : ''}`} src="me.png" alt="Profile" />
          </div>
          <div className={`nav-bar ${isTopLayout ? 'top' : ''}`}>
            {[
              { id: 'home',                label: 'Home' },
              { id: 'about',               label: 'About' },
              { id: 'research-experience', label: 'Research' },
              { id: 'teaching-experience', label: 'Teaching' },
              { id: 'publications',        label: 'Publications' },
              { id: 'talks',               label: 'Talks & Posters' },
            ].map(({ id, label }) => (
              <div
                key={id}
                className={`nav-item ${page === id ? 'active' : ''}`}
                onClick={() => (id === 'home' ? handleNavigationHome() : handleNavigation(id))}
              >
                {label}
              </div>
            ))}
          </div>
        </div>

        {page === 'home' && (
          <div className="home-hero">
            <h1 className="home-name">Hamza Rafi</h1>
            <p className="home-title">Ph.D. Student · Electrical &amp; Computer Engineering · Rutgers University</p>
            <p className="home-tagline">
              On <span className="kw">{tagline}</span><span className="caret">|</span>
            </p>
            <a className="home-email" href="mailto:hamza.rafi@rutgers.edu">hamza.rafi@rutgers.edu</a>
            <HeroViz />
          </div>
        )}

        <div className={`social-media-icons${isTopLayout ? ' compact' : ''}`}>
          <button onClick={openCV} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
            <img src="cv.png" alt="CV" />
          </button>
          <a href="https://scholar.google.com/citations?user=Lo9A4mYAAAAJ&hl=en" target="_blank" rel="noreferrer"><img src="google-scholar.png" alt="Google Scholar" /></a>
          <a href="https://github.com/hamzaa-rafii" target="_blank" rel="noreferrer"><img src="github.png" alt="GitHub" /></a>
          <a href="https://www.linkedin.com/in/hamzarafi/" target="_blank" rel="noreferrer"><img src="linkedin.png" alt="LinkedIn" /></a>
        </div>

        {page === 'home' && (
          <div className="home-tags">
            <span className="home-tag">First-Order Optimization</span>
            <span className="home-tag">Decision-Making under Uncertainty</span>
            <span className="home-tag">Robust &amp; Efficient AI</span>
          </div>
        )}

        {page === 'home' && (
          <div className="home-news">
            <p className="news-title">Recent</p>
            <ul>
              <li><span className="news-date">Nov 2026</span> Presented DREAM at the INFORMS Annual Meeting in San Francisco (<a className="inplace" href="slides/INFORMS2026_DREAM.pdf" target="_blank" rel="noreferrer">slides</a>).</li>
              <li><span className="news-date">Oct 2026</span> New preprint: <a className="inplace" href="https://arxiv.org/abs/2610.37444" target="_blank" rel="noreferrer">DREAM: Delay-Resistant Acceleration with Momentum</a>.</li>
              <li><span className="news-date">Aug 2026</span> Became President of the ECE Graduate Student Association at Rutgers.</li>            </ul>
          </div>
        )}

        {page === 'about' && (
          <div className="about-page">
            <p>I'm a Ph.D. student in Electrical &amp; Computer Engineering at <a className="inplace" href="https://www.rutgers.edu" target="_blank" rel="noreferrer">Rutgers University</a>, co-advised by <a className="inplace" href="https://www.inspirelab.us/people/" target="_blank" rel="noreferrer">Prof. Waheed U. Bajwa</a> (INSPIRE Lab) and <a className="inplace" href="https://www.business.rutgers.edu/faculty/mert-gurbuzbaalaban" target="_blank" rel="noreferrer">Prof. Mert Gürbüzbalaban</a>. I work on first-order optimization and decision-making under uncertainty: how momentum methods cope with delayed gradients, and when a model should defer to an expert.</p>
            <p>Before Rutgers, I earned my B.S. in Electrical Engineering from <a className="inplace" href="https://www.lums.edu.pk/" target="_blank" rel="noreferrer">LUMS</a>, where I did research at the <a className="inplace" href="https://city.lums.edu.pk/" target="_blank" rel="noreferrer">CITY Lab</a> with <a className="inplace" href="https://city.lums.edu.pk/tahir/" target="_blank" rel="noreferrer">Prof. Muhammad Tahir</a> and <a className="inplace" href="https://city.lums.edu.pk/momin-ayub/" target="_blank" rel="noreferrer">Prof. Momin Uppal</a> on diffusion models and urban demand forecasting.</p>
            <p className="section-heading">Education</p>
            <hr />
            <ul className="edu-list">
              <li><span className="edu-degree">Ph.D., Electrical &amp; Computer Engineering</span> · Rutgers University <span className="edu-year">2024–present</span><br /><span className="edu-note">Signal and Information Processing</span></li>
              <li><span className="edu-degree">B.S., Electrical Engineering</span> · LUMS <span className="edu-year">2019–2023</span><br /><span className="edu-note">Graduated with Distinction · Dean's Honor List</span></li>
            </ul>
            <p className="section-heading">Service</p>
            <hr />
            <ul className="edu-list">
              <li><span className="edu-degree">President, ECE Graduate Student Association</span> · Rutgers University <span className="edu-year">2026–present</span></li>
            </ul>
            <p className="section-heading">Outside research</p>
            <hr />
            <p>Cricket, volleyball, anime, and competitive games like Counter-Strike and Pokémon Champions.</p>
          </div>
        )}

        {page === 'research-experience' && (
          <div className="about-page">
            <p className="section-heading">Research areas</p>
            <hr />
            <div className="home-tags research-tags">
              <span className="home-tag">First-Order Optimization</span>
              <span className="home-tag">Decision-Making under Uncertainty</span>
              <span className="home-tag">Robust &amp; Efficient AI</span>
            </div>
            <p className="role-desc">
              How do optimization algorithms behave when their inputs are delayed or imperfect, and when should a learning system trust its own prediction versus defer to an expert?
            </p>
            <p className="section-heading">Experience</p>
            <hr />
            <p className="section-heading" style={{ marginTop: 0 }}>Rutgers University</p>
            <div className="timeline">
              <Card
                title="Robust First-Order Methods under Delay — 2026–Present"
                summary="How well do momentum methods hold up when gradients arrive late?"
                tags={['Optimization', 'Momentum', 'Theory']}
                points={[
                  'Extend delay analyses from gradient descent to general momentum methods',
                  'Derive theoretical guarantees and verify them in simulation',
                  'Reproducible codebase; led to the DREAM preprint',
                ]}
                link={{ label: 'Read the DREAM preprint', href: 'https://arxiv.org/abs/2610.37444' }}
              />
              <Card
                title="Efficient Decision-Making under Uncertainty — 2025–Present"
                summary="When should a model answer, and when should it defer to an expert?"
                tags={['Learning to Defer', 'Uncertainty']}
                points={[
                  'Statistically grounded rules for learning-to-defer',
                  'Balance model confidence, deferral cost, and compute',
                  'Experiment pipelines for uncertainty-guided classification',
                ]}
              />
            </div>
            <p className="section-heading">Lahore University of Management Sciences</p>
            <div className="timeline">
              <Card
                title="Training-Free Guidance for Stable Diffusion 2 — 2023–2024"
                summary="Getting text-to-image models to follow prompts better, without retraining."
                tags={['Diffusion Models', 'Computer Vision']}
                points={[
                  'Analyzed cross-attention between prompt words and image regions',
                  'Studied how text conditioning shapes intermediate representations',
                  'Explored training-free guidance for prompt adherence and quality',
                ]}
              />
              <Card
                title="Forecasting Taxi Demand in Lahore — 2022–2023"
                summary="Senior-year project with Prof. Muhammad Tahir, using real Careem ride data."
                tags={['Time Series', 'Deep Learning']}
                points={[
                  'Built and visualized geo-temporal demand features',
                  'Designed an LSTM + Vision Transformer forecasting model',
                  'Analyzed spatial and temporal drivers of demand',
                ]}
              />
            </div>
          </div>
        )}

        {page === 'teaching-experience' && (
          <div className="about-page">
            <p className="section-heading">Rutgers University</p>
            <div className="timeline">
              <Card
                title="Machine Learning for Engineers — Fall 2024, Fall 2025"
                summary="TA for Prof. Waheed U. Bajwa · 50+ students"
                points={[
                  'Led weekly recitations',
                  'Held office hours and wrote quizzes',
                  'Graded exams and reviewed final projects',
                ]}
              />
              <Card
                title="Programming Methodology II — Fall 2024"
                summary="TA for Prof. Yao Liu · 100+ students"
                points={[
                  'Held office hours and helped students debug code',
                  'Graded and proctored exams',
                ]}
              />
            </div>
            <p className="section-heading">Lahore University of Management Sciences</p>
            <div className="timeline">
              <Card
                title="Engineering Laboratory — Spring 2023"
                summary="TA for Prof. Momin Uppal · 100+ students"
                points={[
                  'Ran weekly lab sessions on electrical circuits',
                  'Graded lab manuals and final projects',
                ]}
              />
              <Card
                title="Electromagnetic Fields and Waves — Fall 2022"
                summary="TA for Prof. Imran Cheema"
                points={[
                  'Designed weekly assignments and tutorials',
                  'Graded coursework',
                ]}
              />
              <Card
                title="Engineering Models — Fall 2021"
                summary="TA for Prof. Hasan Mohy-ud-Din"
                points={[
                  'Held weekly office hours on differential equations',
                  'Managed quizzes, exams, and assignments',
                ]}
              />
            </div>
          </div>
        )}

        {page === 'publications' && (
          <div className="about-page publications-page">
            <p className="section-heading">Preprints</p>
            <hr />
            <Publication
              title="DREAM: Delay-Resistant Acceleration with Momentum"
              authors={['Mert Gürbüzbalaban', 'M. Hamza Rafi', 'Necdet Serhat Aybat', 'Waheed U. Bajwa']}
              venue="arXiv preprint arXiv:2610.37444, 2026"
              links={[
                { label: 'arXiv', href: 'https://arxiv.org/abs/2610.37444' },
                { label: 'PDF',   href: 'https://arxiv.org/pdf/2610.37444' },
              ]}
            />
          </div>
        )}

        {page === 'talks' && (
          <div className="about-page publications-page">
            <p className="section-heading">Conference Talks</p>
            <hr />
            <Talk
              title="DREAM: Delay-Resistant Acceleration with Momentum"
              subtitle="Optimal Acceleration under Delayed Gradients"
              note="Joint work with Mert Gürbüzbalaban, Necdet Serhat Aybat, and Waheed U. Bajwa"
              event="INFORMS Annual Meeting · San Francisco, CA · November 2026"
              links={[
                { label: 'Slides', href: 'slides/INFORMS2026_DREAM.pdf' },
                { label: 'Paper',  href: 'https://arxiv.org/abs/2610.37444' },
              ]}
            />
            <p className="section-heading">Posters</p>
            <hr />
            <Talk
              title="DREAM: Delay-Resistant Acceleration with Momentum"
              note="Joint work with Mert Gürbüzbalaban, Necdet Serhat Aybat, and Waheed U. Bajwa"
              event="Rutgers ECE Research Day · 2026"
              links={[
                { label: 'Poster', href: 'posters/ResearchDay2026_DREAM.pdf' },
                { label: 'Paper',  href: 'https://arxiv.org/abs/2610.37444' },
              ]}
            />
          </div>
        )}

        <footer className="site-footer">
          <ViewCounter />
        </footer>
      </div>
    </div>
  );
}

function AppWrapper() {
  return (
    <Router>
      <Routes>
        <Route path="/"                     element={<App />} />
        <Route path="/about"                element={<App />} />
        <Route path="/research-experience"  element={<App />} />
        <Route path="/teaching-experience"  element={<App />} />
        <Route path="/publications"         element={<App />} />
        <Route path="/talks"                element={<App />} />
        <Route path="/grants"               element={<App />} />
      </Routes>
    </Router>
  );
}

export default AppWrapper;
