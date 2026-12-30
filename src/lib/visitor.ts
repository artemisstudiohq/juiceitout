/** Browser side: a random id for this browser, so repeat visits and likes count once. It says nothing about who the person is. */
const uuid = () => {
  const h = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
export const newId = uuid;

let id = '';
export function visitorId(): string {
  if (id) return id;
  try {
    id = localStorage.getItem('jio-visitor') ?? '';
    if (!id) localStorage.setItem('jio-visitor', (id = uuid()));
  } catch { id = uuid(); } // storage is off: counts as a new visitor each time
  return id;
}

/** What this browser has liked: "post:4", "comment:12". */
export const likes = {
  read(): Set<string> {
    try { return new Set(JSON.parse(localStorage.getItem('jio-likes') ?? '[]') as string[]); } catch { return new Set(); }
  },
  set(key: string, on: boolean) {
    const s = this.read();
    if (on) s.add(key); else s.delete(key);
    try { localStorage.setItem('jio-likes', JSON.stringify([...s])); } catch { /* storage is off */ }
  },
};

export const post = (url: string, data: object) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), keepalive: true });
