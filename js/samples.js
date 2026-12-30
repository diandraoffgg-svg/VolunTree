const base = '../assets/images/stories/';
export const samples = [
    ['local', 'Community Food Sharing', 'Share kindness by distributing essential food supplies to communities in need.', 'Purwokerto, Indonesia', 'pantry.webp'],
    ['local', 'Grow a Greener Future', 'Take part in community tree planting and create a greener environment.', 'Yogyakarta, Indonesia', 'planting.webp'],
    ['local', 'Learning Together', 'Inspire young minds through meaningful educational activities.', 'Bandung, Indonesia', 'classroom.webp'],
    ['global', 'Global Education Initiative', 'Make education more accessible through collaborative learning.', 'Bangkok, Thailand', 'planning.webp'],
    ['global', 'Ocean Conservation', 'Help preserve marine ecosystems for future generations.', 'Bali, Indonesia', 'coast.webp'],
    ['global', 'Wildlife Conservation', 'Protect wildlife and their natural habitats.', 'Nairobi, Kenya', 'wildlife.webp']
].map(([scope, title, description, location, image], i) => ({
    id: `demo-${i}`,
    scope,
    title,
    description,
    location,
    image_url: base + image
}));
