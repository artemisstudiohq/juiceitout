/**
 * Catalogue copy and art from the Figma "Website" page (Product Page and the
 * four Product Description frames). Prices for products that can be ordered
 * come from the `products` table in D1, so the admin dashboard can change them;
 * `displayPrice` is only shown for products that are not on sale yet.
 */
export interface CatalogueItem {
  slug: string;
  name: string;
  /** Big sticker title on the banner. */
  bannerTitle: string;
  tagline: string;
  /** Banner background and its tagline colour. */
  bannerColor: string;
  taglineColor?: string;
  /** Colour of the card behind the product shot on the Products page. */
  cardColor: string;
  /** Colour of the card next to "Key Features". */
  featureColor: string;
  image: 'journal' | 'pocket';
  summary: string;
  description: string;
  features: string[];
  comingSoon: boolean;
  /** Keep showing the product shot while it's coming soon (instead of the "Coming Soon" card). */
  showArtWhileSoon?: boolean;
  /** Price for display only, used while a product is coming soon. */
  displayPrice: string;
}

export const catalogue: CatalogueItem[] = [
  {
    slug: 'ideas-journal',
    name: 'JIO- Ideas Journal',
    bannerTitle: 'jio-ideas journal',
    tagline: 'From scattered thoughts to structured brilliance.',
    bannerColor: 'var(--yellow)',
    cardColor: 'var(--yellow)',
    featureColor: 'var(--green)',
    image: 'journal',
    summary:
      'The JIO Ideas Journal is more than just a place to write things down — it’s your thinking partner. Designed for people who constantly have ideas but struggle to bring them to life, this journal helps you organize, process, and execute your thoughts in a way that feels natural, not forced.',
    description:
      'The JIO Ideas Journal is more than just a place to write things down — it’s your thinking partner. Designed for people who constantly have ideas but struggle to bring them to life, this journal helps you organize, process, and execute your thoughts in a way that feels natural, not forced. It merges introspection with action, allowing you to meet your ideas wherever you are — not where a template expects you to be. Built with soul and intention, this is where your lightbulb moments finally become your next big move.',
    features: [
      'Room for 12 ideas in one journal',
      'Guided framework to move from idea to execution',
      'Space for raw idea capture, brainstorming, and planning',
      'Reflection prompts that merge clarity and intuition',
      'Fluid structure that adapts to your workflow',
      'Undated layout — start anytime, pause anytime',
      'Designed for visionaries, creators, and problem-solvers',
    ],
    comingSoon: false,
    displayPrice: '₦30,000.00',
  },
  {
    slug: 'echoes-and-light',
    name: 'JIO- Echoes & Light',
    bannerTitle: 'jio-echoes & light',
    tagline: 'Catch the Word. Carry the Light.',
    bannerColor: 'var(--green)',
    cardColor: 'var(--green)',
    featureColor: 'var(--yellow)',
    image: 'journal',
    summary:
      'Echoes and Light is not just a sermon journal — it’s a sacred space where the whispers of heaven are captured and illuminated for daily practice. It’s built for Christians who desire more than just note-taking, but transformation. With thoughtful prompts and structure, the journal turns teachings, revelations, and prophecies into tools for intentional living.',
    description:
      'Echoes and Light is the JIO Sermon Journal created for believers who are intentional about stewarding God’s Word. It gives structure to your spiritual growth by helping you record, reflect, and revisit teachings, instructions, and prophecies. Whether you’re writing down a Sunday message, tracking your mindset shifts, or anchoring a word God gave you in prayer, this journal becomes a spiritual archive — one you can trace, trust, and grow from. This is how you echo the truth and walk in the light.',
    features: [
      'Structured layout for sermon notes and key scriptures',
      'Dedicated space for prophecies and spiritual instructions',
      'Reflection prompts for personal growth tracking',
      'Weekly spiritual review pages',
      'Helps you build a blueprint for living out the Word',
    ],
    comingSoon: true,
    displayPrice: '₦25,000.00',
  },
  {
    slug: 'soul-dump',
    name: 'JIO- The Soul Dump',
    bannerTitle: 'jio-the soul dump',
    tagline: 'Where your inner world gets to breathe.',
    bannerColor: 'var(--purple)',
    taglineColor: '#fff',
    cardColor: 'var(--purple)',
    featureColor: 'var(--tomato)',
    image: 'journal',
    summary:
      'The Soul Dump is your emotional escape room — a raw, blank space where you can empty your mind and pour your heart without filters or format. No prompts, no pressure, no perfection. Just you, the page, and whatever needs to be released.',
    description:
      'The Soul Dump is your safe, sacred space to write without judgment. No prompts, no boxes, no pressure — just blank pages that hold whatever is weighing on your heart or dancing in your head. Whether it’s a brain dump, an emotional release, or pure free writing, this journal helps you exhale in ink. Created for moments when structure is too loud and all you need is a place to just be; The Soul Dump helps you make space on the outside for what’s crowding you on the inside.',
    features: [
      '100% blank pages — no prompts, no rules',
      'Ideal for journaling, brain dumps, venting, or sketching',
      'Thick paper that absorbs pen, pencil, or marker',
      'Lay-flat binding for easy, relaxed writing',
      'Compact enough to carry everywhere',
      'A release space for mental and emotional clarity',
    ],
    comingSoon: true,
    displayPrice: '₦15,000.00',
  },
  {
    slug: 'pocket-buddy',
    name: 'JIO- Pocket Buddy',
    bannerTitle: 'jio-pocket buddy',
    tagline: 'Big ideas start small — catch them before they disappear.',
    bannerColor: 'var(--pink)',
    cardColor: 'var(--pink)',
    featureColor: 'var(--yellow)',
    image: 'pocket',
    summary:
      'The Pocket Buddy is your creative sidekick — a slim, blank notebook made to go wherever you do. It helps you jot down raw thoughts, random sparks, and sudden genius the moment they hit. When you’re ready, bring those ideas to life with structure and depth in your Juice It Out Ideas Journal.',
    description:
      'Your mind doesn’t wait till you’re home. Pocket Buddy is your quick-capture creative sidekick — a slim notepad made for scribbles, flashes of genius, and messy first thoughts. Toss it in your bag, your car, your back pocket, and let it catch what your mind creates on the fly. Later, when you’re in a quiet space, you can bring those ideas to life inside your JIO Ideas Journal. Think of it as your brain’s outpost in the real world — compact, cool, and always ready.',
    features: [
      'Compact, pocket-sized for mobility',
      'Minimal, clean design for fast idea capture',
      'Pages for versatility (sketches or notes)',
      'Durable cover for on-the-go handling',
      'Perfect companion to the JIO Ideas Journal',
      'Ideal for creatives, planners, and innovators',
    ],
    comingSoon: true, // Not on Selar yet (Prince, 2026-12-02).
    showArtWhileSoon: true,
    displayPrice: '₦3,500.00',
  },
];

export const findCatalogueItem = (slug: string) => catalogue.find((p) => p.slug === slug);
