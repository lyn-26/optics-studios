// Sample data for the test version. Each export matches a table in
// supabase/schema.sql so the app can be pointed at Supabase later.

const img = (seed, w = 800, h = 1000) => `https://picsum.photos/seed/optics-${seed}/${w}/${h}`;

export const TIME_SLOTS = ["09:00", "11:00", "13:00", "15:00", "17:00"];

export const DEPOSIT_RATE = 0.25;

// categories
export const categories = [
  { id: "wedding", name: "Wedding", blurb: "Full-day storytelling from getting ready to the last dance." },
  { id: "engagement", name: "Engagement", blurb: "Relaxed couple sessions on location or in studio." },
  { id: "family", name: "Family", blurb: "Natural, playful portraits of the people who matter most." },
  { id: "graduation", name: "Graduation", blurb: "Cap-and-gown portraits around campus or in studio." },
  { id: "portrait", name: "Portrait", blurb: "Individual portraits for personal milestones." },
  { id: "headshot", name: "Headshots", blurb: "Clean professional headshots for teams and individuals." },
  { id: "product", name: "Product", blurb: "Catalog and lifestyle shots for small businesses." },
  { id: "marketing", name: "Marketing", blurb: "Brand imagery for websites, social media and campaigns." },
];

// styles (style guide + quiz results)
export const styles = [
  {
    id: "light-airy",
    name: "Light & Airy",
    tagline: "Bright, soft and romantic",
    description:
      "Overexposed just a touch, with soft pastel tones and lifted shadows. Feels calm, happy and timeless.",
    lens: "85mm f/1.4 for creamy backgrounds",
    lighting: "Open shade or window light, plus a white reflector",
    bestFor: ["Wedding", "Engagement", "Family"],
    photo: img("style-airy", 900, 700),
  },
  {
    id: "moody",
    name: "Dark & Moody",
    tagline: "Rich shadows and deep color",
    description:
      "Deeper blacks, warm highlights and dramatic contrast. Cinematic and intimate, great for evening sessions.",
    lens: "35mm f/1.4 for environmental frames",
    lighting: "Single off-camera light with a grid, or golden-hour backlight",
    bestFor: ["Engagement", "Portrait", "Wedding"],
    photo: img("style-moody", 900, 700),
  },
  {
    id: "editorial",
    name: "Editorial",
    tagline: "Polished and magazine-ready",
    description:
      "Posed, styled and sharp. Strong lines, clean backdrops and confident direction from the photographer.",
    lens: "70-200mm f/2.8 for compression and flattering faces",
    lighting: "Studio strobes with a large octabox and seamless paper",
    bestFor: ["Headshots", "Marketing", "Portrait", "Graduation"],
    photo: img("style-editorial", 900, 700),
  },
  {
    id: "documentary",
    name: "Documentary",
    tagline: "Real moments, lightly guided",
    description:
      "Unposed and candid. The photographer blends in and captures what actually happens, with true-to-life color.",
    lens: "24-70mm f/2.8 to move fast",
    lighting: "Available light, with on-camera bounce flash indoors",
    bestFor: ["Family", "Wedding", "Product"],
    photo: img("style-documentary", 900, 700),
  },
];

// photos (portfolio)
const photoDefs = [
  ["wedding", "light-airy", "Vineyard vows", "Late-afternoon ceremony at a Yakima Valley winery."],
  ["wedding", "moody", "Candlelit reception", "Evening reception lit only by candles and string lights."],
  ["wedding", "documentary", "Getting ready", "The quiet hour before the ceremony."],
  ["wedding", "editorial", "Bridal portrait", "Styled portrait on seamless paper in the studio."],
  ["engagement", "light-airy", "Palouse sunrise", "Sunrise session among the rolling hills."],
  ["engagement", "moody", "City lights", "Downtown at blue hour."],
  ["engagement", "documentary", "Coffee date", "Their favorite cafe, just as it is."],
  ["family", "light-airy", "Backyard picnic", "Three generations on a summer afternoon."],
  ["family", "documentary", "Sunday morning", "Pancakes, pajamas and a lot of laughing."],
  ["family", "editorial", "Studio family portrait", "Matching neutrals on a warm grey backdrop."],
  ["graduation", "editorial", "Class of 2026", "Cap-and-gown portrait in the studio."],
  ["graduation", "light-airy", "Campus walk", "Golden hour across the campus mall."],
  ["portrait", "moody", "Window light", "A single window and a dark room."],
  ["portrait", "editorial", "Musician portrait", "Promo portrait for an album release."],
  ["portrait", "light-airy", "Senior portrait", "Soft field portrait for a high-school senior."],
  ["headshot", "editorial", "Law firm team", "Consistent headshots for a 12-person team."],
  ["headshot", "editorial", "Realtor headshot", "Bright, approachable headshot for listings."],
  ["product", "editorial", "Ceramics catalog", "Clean catalog shots on white."],
  ["product", "documentary", "Coffee roaster", "Lifestyle shots inside a small-batch roastery."],
  ["marketing", "documentary", "Bakery brand day", "Behind the counter for a local bakery's website."],
  ["marketing", "moody", "Cocktail menu", "Moody bar shots for a seasonal menu."],
  ["marketing", "light-airy", "Boutique launch", "Spring collection for a clothing boutique."],
  ["family", "moody", "Newborn at home", "Soft evening light in the nursery."],
  ["engagement", "editorial", "Studio engagement", "Classic posed portraits for save-the-dates."],
];

export const photos = photoDefs.map(([category, style, title, description], i) => ({
  id: `p${i + 1}`,
  category,
  style,
  title,
  description,
  url: img(`${category}-${i}`, 800, i % 3 === 0 ? 1000 : 640),
}));

// packages
export const packages = [
  {
    id: "mini",
    name: "Mini Session",
    price: 175,
    hours: 0.5,
    images: 15,
    description: "30 minutes, one location, 15 edited images. Great for headshots and quick portraits.",
    categories: ["headshot", "portrait", "graduation"],
  },
  {
    id: "classic",
    name: "Classic Session",
    price: 350,
    hours: 1,
    images: 40,
    description: "1 hour, up to two outfits, 40 edited images and a private online gallery.",
    categories: ["family", "engagement", "graduation", "portrait", "product"],
  },
  {
    id: "signature",
    name: "Signature Session",
    price: 650,
    hours: 2,
    images: 100,
    description: "2 hours, two locations, 100 edited images, styling help and the dressing room included.",
    categories: ["engagement", "family", "marketing", "product"],
  },
  {
    id: "wedding",
    name: "Wedding Collection",
    price: 2400,
    hours: 8,
    images: 500,
    description: "8 hours of coverage, second shooter, 500+ edited images and a sneak peek in 72 hours.",
    categories: ["wedding"],
  },
];

// addons
export const addons = [
  { id: "dressing", name: "Private dressing room", price: 40, description: "Mirror, steamer and changing space for outfit changes." },
  { id: "hmua", name: "Hair & makeup artist", price: 120, description: "Professional styling 1 hour before your session." },
  { id: "extra-hour", name: "Extra hour of coverage", price: 150, description: "More time, more locations, more images." },
  { id: "rush", name: "Rush editing (72 hours)", price: 90, description: "Your gallery delivered within 3 days." },
  { id: "prints", name: "Print package", price: 85, description: "Ten 5x7 prints and two 8x10 prints on archival paper." },
  { id: "album", name: "Heirloom album", price: 300, description: "20-page lay-flat linen album." },
];

// equipment (rental / borrowing)
export const equipment = [
  { id: "lens-85", name: "85mm f/1.4 portrait lens", type: "Lens", price: 35, stock: 2, description: "Dreamy background blur for portraits." },
  { id: "lens-35", name: "35mm f/1.4 lens", type: "Lens", price: 30, stock: 1, description: "Wide enough for environment, close enough for emotion." },
  { id: "lens-70200", name: "70-200mm f/2.8 zoom", type: "Lens", price: 45, stock: 1, description: "Compression and reach for ceremonies and events." },
  { id: "softbox", name: "Softbox lighting kit", type: "Lighting", price: 40, stock: 2, description: "Two strobes with softboxes and stands." },
  { id: "ringlight", name: "LED ring light", type: "Lighting", price: 15, stock: 3, description: "Even, flattering light for headshots and video." },
  { id: "backdrop", name: "Seamless backdrop set", type: "Studio", price: 25, stock: 2, description: "White, grey and black paper with a stand." },
  { id: "reflector", name: "5-in-1 reflector", type: "Lighting", price: 10, stock: 4, description: "Bounce, diffuse or block sunlight on location." },
];

// session types ("What to expect")
export const sessionTypes = [
  {
    id: "wedding",
    name: "Weddings",
    photo: img("expect-wedding", 900, 600),
    timeline: [
      "Planning call 4–6 weeks before to build your shot list and timeline",
      "Getting-ready coverage, first look and family formals",
      "Ceremony, couple portraits and reception through the send-off",
      "Sneak peek within 72 hours",
    ],
    outfits: "Wear what you love. Bring comfortable shoes for portraits between events.",
    dressingRoom: "Not needed on location, but available for in-studio bridal portraits.",
    turnaround: "6–8 weeks for the full gallery",
  },
  {
    id: "family",
    name: "Family & Portrait",
    photo: img("expect-family", 900, 600),
    timeline: [
      "Arrive 10 minutes early to settle in",
      "Warm-up shots while everyone relaxes",
      "Guided poses, then play and candid moments",
      "Quick preview of favorites on the back of the camera",
    ],
    outfits: "Coordinate, don't match. Pick 2–3 colors and avoid big logos and neon.",
    dressingRoom: "Add the private dressing room to change between outfits in studio.",
    turnaround: "2 weeks (or 72 hours with rush editing)",
  },
  {
    id: "graduation",
    name: "Graduation",
    photo: img("expect-grad", 900, 600),
    timeline: [
      "Meet on campus or in studio",
      "Cap-and-gown portraits first while you're fresh",
      "Casual outfit and favorite campus spots",
      "Optional confetti or champagne pop to finish",
    ],
    outfits: "Steam your gown beforehand. Bring one casual outfit that feels like you.",
    dressingRoom: "Recommended if you're changing out of your gown in studio.",
    turnaround: "10 business days",
  },
  {
    id: "business",
    name: "Headshots & Business",
    photo: img("expect-business", 900, 600),
    timeline: [
      "Short call to understand your brand and how images will be used",
      "Backdrop and lighting set up before you arrive",
      "Live review on a laptop so you pick your favorite on the spot",
      "Team sessions run about 10 minutes per person",
    ],
    outfits: "Solid colors photograph best. Bring a backup top and a lint roller.",
    dressingRoom: "Available for teams with multiple outfit changes.",
    turnaround: "5 business days",
  },
];

// profiles (test accounts). Test-only plaintext passwords: the Supabase
// version uses Supabase Auth instead.
export const users = [
  { id: "u-admin", email: "admin@optics.test", password: "admin123", name: "Studio Admin", phone: "509-555-0100", role: "admin" },
  { id: "u-client", email: "client@optics.test", password: "client123", name: "Jamie Rivera", phone: "509-555-0142", role: "customer" },
];

// helpers for seeding dates relative to today
export function isoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function offset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDate(d);
}

export function buildSeed() {
  const bookings = [
    {
      id: "b1001",
      userId: "u-client",
      name: "Jamie Rivera",
      email: "client@optics.test",
      phone: "509-555-0142",
      category: "family",
      packageId: "classic",
      date: offset(-40),
      time: "15:00",
      addons: ["dressing", "prints"],
      equipment: [],
      notes: "Two kids, ages 4 and 7.",
      moodboard: [],
      status: "Completed",
      depositPaid: true,
      total: 475,
      createdAt: new Date(Date.now() - 60 * 864e5).toISOString(),
    },
    {
      id: "b1002",
      userId: "u-client",
      name: "Jamie Rivera",
      email: "client@optics.test",
      phone: "509-555-0142",
      category: "headshot",
      packageId: "mini",
      date: offset(9),
      time: "11:00",
      addons: ["rush"],
      equipment: [{ id: "ringlight", qty: 1 }],
      notes: "Need a LinkedIn headshot.",
      moodboard: [],
      status: "Pending",
      depositPaid: false,
      total: 280,
      createdAt: new Date(Date.now() - 2 * 864e5).toISOString(),
    },
    {
      id: "b1003",
      userId: null,
      name: "Priya & Sam",
      email: "priya@example.com",
      phone: "509-555-0199",
      category: "engagement",
      packageId: "signature",
      date: offset(6),
      time: "17:00",
      addons: ["hmua"],
      equipment: [{ id: "lens-85", qty: 2 }],
      notes: "Golden hour at the arboretum.",
      moodboard: [],
      status: "Confirmed",
      depositPaid: true,
      total: 840,
      createdAt: new Date(Date.now() - 10 * 864e5).toISOString(),
    },
    {
      id: "b1004",
      userId: null,
      name: "Cascade Bakery",
      email: "hello@cascadebakery.test",
      phone: "509-555-0177",
      category: "marketing",
      packageId: "signature",
      date: offset(6),
      time: "09:00",
      addons: [],
      equipment: [{ id: "softbox", qty: 1 }],
      notes: "Website refresh.",
      moodboard: [],
      status: "Confirmed",
      depositPaid: false,
      total: 690,
      createdAt: new Date(Date.now() - 7 * 864e5).toISOString(),
    },
    {
      id: "b1005",
      userId: null,
      name: "Marcus Lee",
      email: "marcus@example.com",
      phone: "509-555-0123",
      category: "graduation",
      packageId: "classic",
      date: offset(9),
      time: "13:00",
      addons: ["dressing"],
      equipment: [],
      notes: "",
      moodboard: [],
      status: "Pending",
      depositPaid: false,
      total: 390,
      createdAt: new Date(Date.now() - 1 * 864e5).toISOString(),
    },
  ];

  const blockedDates = [
    { date: offset(12), reason: "Studio maintenance" },
    { date: offset(20), reason: "Photographer away" },
  ];

  const galleries = [
    {
      id: "g1",
      userId: "u-client",
      bookingId: "b1001",
      title: "Rivera Family Session",
      date: offset(-40),
      photos: Array.from({ length: 9 }, (_, i) => ({
        id: `g1-${i + 1}`,
        url: img(`rivera-${i}`, 900, i % 2 ? 700 : 1100),
        favorite: i === 0 || i === 4,
      })),
    },
  ];

  return {
    version: 1,
    users,
    packages,
    addons,
    equipment,
    bookings,
    blockedDates,
    galleries,
  };
}
