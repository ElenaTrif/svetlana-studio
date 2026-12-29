// Built-in copy of the content that was hardcoded in the site before the
// admin panel. It is rendered first (SEO, no empty screen) and stays as the
// fallback whenever Supabase is not configured or unreachable.
// Keep it in sync with the seed in supabase/migrations/0001_admin.sql.

export const fallbackCategories = [
  {
    id: "fallback-cat-1",
    title_fr: "POSES COMPLÈTES",
    services: [
      { id: "fallback-s1", title_fr: "Classique 1D", price_eur: 45, duration_min: 120, note_fr: null },
      { id: "fallback-s2", title_fr: "Pose mixte", price_eur: 50, duration_min: 120, note_fr: null },
      { id: "fallback-s3", title_fr: "Effet mouillé", price_eur: 50, duration_min: 120, note_fr: null },
      { id: "fallback-s4", title_fr: "Volume russe (3D à 5D)", price_eur: 60, duration_min: 120, note_fr: null },
    ],
  },
  {
    id: "fallback-cat-2",
    title_fr: "REMPLISSAGES CLASSIQUE",
    services: [
      { id: "fallback-s5", title_fr: "2 semaines", price_eur: 25, duration_min: 60, note_fr: null },
      { id: "fallback-s6", title_fr: "3 semaines", price_eur: 35, duration_min: 90, note_fr: null },
    ],
  },
  {
    id: "fallback-cat-3",
    title_fr: "REMPLISSAGES MIXTE",
    services: [
      { id: "fallback-s7", title_fr: "2 semaines", price_eur: 30, duration_min: 90, note_fr: null },
      { id: "fallback-s8", title_fr: "3 semaines", price_eur: 40, duration_min: 90, note_fr: null },
    ],
  },
  {
    id: "fallback-cat-4",
    title_fr: "REMPLISSAGES VOLUME RUSSE",
    services: [
      { id: "fallback-s9", title_fr: "2 semaines", price_eur: 35, duration_min: 90, note_fr: null },
      { id: "fallback-s10", title_fr: "3 semaines", price_eur: 45, duration_min: 120, note_fr: null },
    ],
  },
  {
    id: "fallback-cat-5",
    title_fr: "SOURCILS",
    services: [
      { id: "fallback-s11", title_fr: "Mise en forme + teinture au henné", price_eur: 30, duration_min: 60, note_fr: null },
    ],
  },
  {
    id: "fallback-cat-6",
    title_fr: "AUTRES PRESTATIONS",
    services: [
      { id: "fallback-s12", title_fr: "Dépose des extensions de cils", price_eur: 10, duration_min: 30, note_fr: null },
      { id: "fallback-s13", title_fr: "Ajout de cils colorés ou de strass", price_eur: 10, duration_min: 20, note_fr: null },
    ],
  },
];

const fallbackPhotoPaths = [
  "/photo1.jpg",
  "/photo2.jpg",
  "/photo3.jpg",
  "/photo4.jpg",
  "/photo5.jpg",
  "/photo6.jpg",
  "/photo7.jpg",
  "/photo8.jpg",
  "/photo9.webp",
  "/photo10.webp",
  "/photo11.webp",
  "/photo12.webp",
  "/photo14.webp",
  "/photo15.webp",
  "/photo16.webp",
  "/photo17.webp",
  "/photo18.webp",
  "/photo19.webp",
  "/photo20.webp",
  "/photo21.webp",
  "/photo22.webp",
  "/photo23.webp",
  "/photo24.webp",
  "/photo25.webp",
  "/photo26.webp",
  "/photo27.webp",
  "/photo28.webp",
  "/photo29.webp",
  "/photo30.webp",
];

export const fallbackPhotos = fallbackPhotoPaths.map((path, index) => ({
  id: `fallback-photo-${index + 1}`,
  image_url: path,
  alt_fr: `Photo ${index + 1}`,
}));

export const fallbackReviews = [
  {
    id: "fallback-review-1",
    author: "Laura",
    rating: 5,
    text_fr:
      "Un excellent travail, à l'écoute et et un calme très apprécié. Un pure bonheur ! J’adore mes nouveaux cils ! Vous pouvez y aller les yeux fermés 😁",
  },
  {
    id: "fallback-review-2",
    author: "Claverie E.",
    rating: 5,
    text_fr:
      "Pose cil à cil est une merveille, agrandit le regard et met en valeur les yeux ! Bravo Svetlana et merci pour vos conseils et votre professionnalisme.",
  },
  {
    id: "fallback-review-3",
    author: "Robert M.",
    rating: 5,
    text_fr:
      "L’accueil de Svetlana vous met de suite en confiance. Très à l’écoute, son travail est très professionnel ! D ouceur et minutie ! Vivement mon prochain rendez-vous 😊",
  },
  {
    id: "fallback-review-4",
    author: "Robert M.",
    rating: 5,
    text_fr:
      "Très satisfaite de mes extensions de cils. Svetlana est vraiment très minutieuse et très douce. J’admire son travail effectué avec passion !",
  },
  {
    id: "fallback-review-5",
    author: "Tatiana P.",
    rating: 5,
    text_fr:
      "Un immense merci à cette merveilleuse professionnelle des cils ! Son travail est précis, soigné et réalisé avec beaucoup d’attention aux détails. Je recommande à 100 % ! 💖",
  },
  {
    id: "fallback-review-6",
    author: "Robert M.",
    rating: 5,
    text_fr:
      "A nouveau une séance très agréable, au calme avec Svetlana qui s’est très bien occupée de mes cils. Merci 🙏 beaucoup. Je recommande en toute confiance !",
  },
];

export const fallbackAnnouncement = null;
