/** Browser side of the robot check. See src/components/RobotCheck.astro. */
interface Turnstile {
  render(el: HTMLElement, o: Record<string, unknown>): string;
  reset(id: string): void;
}
declare global { interface Window { turnstile?: Turnstile } }

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TICK = 'Please tick the box to show you’re human.';
let loading: Promise<Turnstile> | undefined;

function load(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
    s.onerror = () => reject(new Error('turnstile blocked'));
    document.head.appendChild(s);
  }).catch((e) => { loading = undefined; throw e; }); // the next attempt loads it again
  return loading;
}

/** Holds the form's submit back until the check has passed, then sends it. */
export function guardForm(box: HTMLElement) {
  const form = box.closest('form');
  if (!form) return;
  const note = box.querySelector<HTMLElement>('[data-note]')!;
  let widget: string | undefined, starting = false, token = '', waiting = false, ticking = false;

  const say = (text: string) => { note.textContent = text; note.hidden = !text; };
  const failed = () => {
    waiting = false;
    say('We couldn’t run the robot check. Check your connection, turn off any ad blocker for this page, and try again.');
  };

  async function start() {
    if (widget !== undefined || starting) return;
    starting = true;
    try {
      const t = await load();
      widget = t.render(box.querySelector<HTMLElement>('[data-widget]')!, {
        sitekey: box.dataset.robotCheck, appearance: 'interaction-only', size: 'flexible',
        callback: (value: string) => {
          token = value;
          say('');
          if (waiting) { waiting = false; form!.requestSubmit(); }
        },
        'before-interactive-callback': () => { ticking = true; if (waiting) say(TICK); },
        'after-interactive-callback': () => { ticking = false; },
        'expired-callback': () => { token = ''; },
        'error-callback': () => { token = ''; failed(); return true; },
      });
    } catch { failed(); }
    starting = false;
  }

  form.addEventListener('focusin', () => void start(), { once: true });
  form.addEventListener('submit', (e) => {
    if (token) {
      // Each pass works once. Forms sent without leaving the page need a new one for another try.
      setTimeout(() => { token = ''; if (widget !== undefined) window.turnstile?.reset(widget); }, 0);
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    waiting = true;
    say(ticking ? TICK : 'Checking you’re human…');
    void start();
  }, { capture: true });
}
