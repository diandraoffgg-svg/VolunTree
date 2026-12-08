const base = '../assets/images/illustrations/';
export const samples = [
  ['local', 'Community Food Sharing', 'Share kindness by distributing essential food supplies to communities in need.', 'Purwokerto, Indonesia', 'angelica-hasbon-Kyy4lnV2Kk4-unsplash.jpg'],
  ['local', 'Grow a Greener Future', 'Take part in community tree planting and create a greener environment.', 'Yogyakarta, Indonesia', 'kazuend-19SC2oaVZW0-unsplash.jpg'],
  ['local', 'Learning Together', 'Inspire young minds through meaningful educational activities.', 'Bandung, Indonesia', 'annie-spratt-cVEOh_JJmEE-unsplash.jpg'],
  ['global', 'Global Education Initiative', 'Make education more accessible through collaborative learning.', 'Bangkok, Thailand', 'annie-spratt-cVEOh_JJmEE-unsplash.jpg'],
  ['global', 'Ocean Conservation', 'Help preserve marine ecosystems for future generations.', 'Bali, Indonesia', 'luca-bravo-ESkw2ayO2As-unsplash.jpg'],
  ['global', 'Wildlife Conservation', 'Protect wildlife and their natural habitats.', 'Nairobi, Kenya', 'kazuend-19SC2oaVZW0-unsplash.jpg']
].map(([scope, title, description, location, image], i) => ({
  id: `demo-${i}`,
  scope,
  title,
  description,
  location,
  image_url: base + image
}));
