// Light part of the universe: hero text, role line, stop navigation. The 3D scene loads after first paint.
import type { SceneData } from '../../data/site';

export type Hooks = {
  onStop: (i: number) => void;
  goTo: (i: number) => void;
};

export function initUniverse() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const stops = [...stage.querySelectorAll<HTMLElement>('.stop')];
  const stopBtns = [...stage.querySelectorAll<HTMLButtonElement>('.stops button')];

  /* Hero name: letters rise in; the h1 keeps its accessible name */
  const nameEl = document.getElementById('hero-name');
  if (nameEl) {
    const full = nameEl.textContent?.trim() ?? '';
    nameEl.setAttribute('aria-label', full);
    let i = 0;
    nameEl.innerHTML = full
      .split(' ')
      .map((word) => '<span class="w" aria-hidden="true">' + [...word].map((c) => `<span class="ch" style="--i:${i++}">${c}</span>`).join('') + '</span>')
      .join(' ');
    if (!reduce.matches) nameEl.classList.add('play');
  }

  /* Role line: four roles in one fixed-width slot */
  const roles = [...stage.querySelectorAll<HTMLElement>('.role')];
  let ri = 0;
  let roleTimer: number | undefined;
  const nextRole = () => {
    const cur = roles[ri];
    cur.classList.remove('on');
    cur.classList.add('out');
    setTimeout(() => cur.classList.remove('out'), 450);
    ri = (ri + 1) % roles.length;
    roles[ri].classList.add('on');
  };
  const startRoles = () => { if (roleTimer === undefined && !reduce.matches) roleTimer = window.setInterval(nextRole, 2600); };
  const stopRoles = () => { clearInterval(roleTimer); roleTimer = undefined; };
  startRoles();

  const goTo = (i: number) => {
    const top = stage.getBoundingClientRect().top + scrollY;
    // The scene sets the segment length (it grows on short screens); before it loads, use the CSS default
    const seg = Number(stage.dataset.seg) || innerHeight * 0.85;
    scrollTo({ top: top + seg * i + 2, behavior: reduce.matches ? 'auto' : 'smooth' });
  };
  // Keyboard and screen reader users land on the heading of the stop they picked. Hidden stops cannot take
  // focus, so with motion the focus waits until the camera arrives there.
  const navEl = stage.querySelector<HTMLElement>('.nav');
  const narrow = matchMedia('(max-width: 879px)');
  let current = 0, pendingFocus = -1;
  const focusStop = (i: number) => stops[i].querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
  stopBtns.forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.go);
      goTo(i);
      if (reduce.matches || stage.classList.contains('static')) setTimeout(() => focusStop(i), 50);
      else if (i === current) focusStop(i);
      else { pendingFocus = i; setTimeout(() => { if (pendingFocus === i) pendingFocus = -1; }, 8000); }
    }),
  );

  const onStop = (i: number) => {
    if (i >= 0) current = i;
    if (i >= 0 && i === pendingFocus) { pendingFocus = -1; requestAnimationFrame(() => focusStop(i)); }
    // Phones: keep the outgoing panel up while travelling (i = -1) until the next stop arrives, so the screen
    // never goes blank between stops. Wider screens fade it out so the flight between worlds is visible.
    const shown = i >= 0 ? i : narrow.matches ? current : -1;
    stops.forEach((s, k) => s.classList.toggle('on', k === shown));
    // The nav photo shows once you have left the hero (which carries the big one)
    navEl?.classList.toggle('away', i !== 0);
    if (i >= 0) stopBtns.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    if (i === 0) startRoles();
    else stopRoles();
  };

  const dataEl = document.getElementById('scene-data');
  const data = JSON.parse(dataEl?.textContent || '{}') as SceneData;
  const load = () =>
    import('./scene')
      .then((m) => m.startScene(stage, data, { onStop, goTo }))
      .catch(() => stage.classList.add('static', 'no-gl'));
  if ('requestIdleCallback' in window) (window as Window).requestIdleCallback(load, { timeout: 1200 });
  else setTimeout(load, 300);
}
