// Page-wide interactions: reveals, counters, timeline, research tabs, summaries, BibTeX copy, tilt, magnetic buttons, cursor.
import { inView } from 'motion';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');

/* Section reveals: content is visible without JS; with JS it rises in once */
document.querySelectorAll<HTMLElement>('.reveal').forEach((el) => {
  if (reduce.matches) { el.classList.add('in'); return; }
  inView(el, () => { el.classList.add('in'); }, { amount: 0.15 });
});

/* Counters: count up once in view, width reserved so nothing shifts. The real number stays in the page
   until the count-up starts, so anything that reads the page without scrolling (link previews, crawlers,
   AI tools) sees "6+ years", never "0+ years". */
document.querySelectorAll<HTMLElement>('.counter .num span').forEach((el) => {
  if (reduce.matches) return;
  const end = Number(el.dataset.to);
  // Keep as many decimals as the real number has (15.2 must not land on 15)
  const dp = (el.dataset.to?.split('.')[1] ?? '').length;
  const fmt = (v: number) => (el.dataset.prefix ?? '') + v.toLocaleString('en-CA', { minimumFractionDigits: dp, maximumFractionDigits: dp }) + (el.dataset.suffix ?? '');
  inView(el, () => {
    el.textContent = fmt(0);
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 1200);
      el.textContent = fmt(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { amount: 0.3 });
});

/* Timeline: the line draws with scroll */
const tl = document.getElementById('timeline');
const fill = document.getElementById('tl-fill');
if (tl && fill) {
  const items = [...tl.querySelectorAll<HTMLElement>('.tl-item')];
  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = innerHeight;
    const r = tl.getBoundingClientRect();
    const p = reduce.matches ? 1 : Math.min(1, Math.max(0, (vh * 0.75 - r.top) / r.height));
    fill.style.transform = `scaleY(${p.toFixed(3)})`;
    items.forEach((it) => it.classList.toggle('lit', reduce.matches || it.getBoundingClientRect().top < vh * 0.75));
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}

/* Research tabs with arrow-key support */
document.querySelectorAll<HTMLElement>('[data-tabs]').forEach((root) => {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls') ?? '') as HTMLElement);
  const ind = root.querySelector<HTMLElement>('.tab-ind');
  const moveInd = (i: number) => { if (ind) { ind.style.width = `${tabs[i].offsetWidth}px`; ind.style.transform = `translateX(${tabs[i].offsetLeft}px)`; } };
  const select = (i: number, focus: boolean) => {
    tabs.forEach((t, j) => { const on = i === j; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; panels[j].hidden = !on; });
    moveInd(i);
    panels[i].classList.remove('enter'); void panels[i].offsetWidth; panels[i].classList.add('enter');
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i, false));
    t.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const k = ({ ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 } as Record<string, number>)[e.key];
      if (k !== undefined) { e.preventDefault(); select(k, true); }
    });
  });
  const current = () => Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
  moveInd(current());
  addEventListener('resize', () => moveInd(current()));
  document.fonts?.ready.then(() => moveInd(current()));
});

/* Expandable summaries */
document.querySelectorAll<HTMLButtonElement>('.linkbtn[aria-controls]').forEach((b) =>
  b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    document.getElementById(b.getAttribute('aria-controls') ?? '')?.classList.toggle('open', open);
  }),
);

/* Copy BibTeX with a small tick */
document.querySelectorAll<HTMLButtonElement>('.copy').forEach((btn) => {
  const lbl = btn.querySelector('.copy-lbl');
  const pre = document.getElementById(btn.dataset.target ?? '');
  if (!lbl || !pre) return;
  btn.addEventListener('click', () => {
    const finish = (text: string) => {
      lbl.textContent = text;
      btn.classList.add('done');
      setTimeout(() => { btn.classList.remove('done'); lbl.textContent = 'Copy BibTeX'; }, 2200);
    };
    const fallback = () => {
      const range = document.createRange();
      range.selectNodeContents(pre);
      const sel = getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      finish('Selected, press Ctrl+C');
    };
    try { navigator.clipboard.writeText(pre.textContent ?? '').then(() => finish('Copied'), fallback); } catch { fallback(); }
  });
});

/* Card tilt and glow */
document.querySelectorAll<HTMLElement>('.card').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    if (!fine.matches) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    card.style.setProperty('--mx', `${((px + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${((py + 0.5) * 100).toFixed(1)}%`);
    if (reduce.matches || !card.classList.contains('tilt')) return;
    card.style.setProperty('--rx', `${(-py * 6).toFixed(2)}deg`);
    card.style.setProperty('--ry', `${(px * 6).toFixed(2)}deg`);
    card.style.setProperty('--px', px.toFixed(3));
    card.style.setProperty('--py', py.toFixed(3));
  });
  card.addEventListener('pointerleave', () => ['--rx', '--ry', '--px', '--py'].forEach((p) => card.style.removeProperty(p)));
});

/* Magnetic buttons */
document.querySelectorAll<HTMLElement>('.mag').forEach((el) => {
  const lbl = el.querySelector<HTMLElement>('.lbl');
  el.addEventListener('pointermove', (e) => {
    if (!fine.matches || reduce.matches) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    el.style.transform = `translate(${(x * 0.25).toFixed(1)}px,${(y * 0.35).toFixed(1)}px)`;
    if (lbl) lbl.style.transform = `translate(${(x * 0.1).toFixed(1)}px,${(y * 0.12).toFixed(1)}px)`;
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; if (lbl) lbl.style.transform = ''; });
});

/* Cursor ring: desktop pointers only; the system cursor stays visible */
const ring = document.getElementById('cursor');
if (ring && fine.matches && !reduce.matches) {
  let x = -100, y = -100, tx = -100, ty = -100, active = false, raf = 0;
  // Runs only while the ring is catching up with the pointer, then stops
  const loop = () => {
    x += (tx - x) * 0.22;
    y += (ty - y) * 0.22;
    ring.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    raf = active && Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(loop) : 0;
  };
  document.addEventListener('pointermove', (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!active) { active = true; x = tx; y = ty; ring.hidden = false; }
    if (!raf) raf = requestAnimationFrame(loop);
    const t = e.target as HTMLElement;
    ring.classList.toggle('hot', !!t.closest('a, button') || t.style.cursor === 'pointer');
  });
  document.addEventListener('pointerleave', () => { active = false; ring.hidden = true; });
}

/* Aurora backgrounds: drift only while on screen; on desktop, lean gently toward the pointer */
document.querySelectorAll<HTMLElement>('.aurora').forEach((el) => {
  if (reduce.matches) return;
  new IntersectionObserver((es) => el.classList.toggle('live', es[0].isIntersecting), { rootMargin: '120px 0px' }).observe(el);
  const host = el.parentElement;
  if (!host || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let raf = 0, nx = 0, ny = 0;
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; el.style.setProperty('--mx', nx.toFixed(3)); el.style.setProperty('--my', ny.toFixed(3)); });
  });
  host.addEventListener('pointerleave', () => { el.style.setProperty('--mx', '0'); el.style.setProperty('--my', '0'); });
});
