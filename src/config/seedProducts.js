// The original four products. They are added to the database automatically
// the first time the server starts with an empty products collection.
// After that, manage products from the admin dashboard; this file is not used again.

const SIZES = ['8 / 41', '9 / 42', '10 / 43'];

module.exports = [
  {
    slug: 'classic-charsadwal-black',
    name: 'Classic Charsadwal — Black',
    origin: 'Charsadda · KPK',
    price: 3799,
    badge: 'Bestseller',
    description: 'The original handstitched Charsadwal in classic Black, made from the finest leather with a rich, lasting shine. Light, breathable, and built to last.',
    sizes: SIZES,
    video: '/images/products/classic-black-video.mp4',
    images: ['/images/products/classic-black-a.jpg', '/images/products/classic-black-b.jpg', '/images/products/classic-black-c.jpg'],
    status: 'active',
    sortOrder: 1,
    reviews: [
      { name: 'Hamza R.', city: 'Lahore', rating: 5, text: 'Ordered the black pair. Quality is excellent, the leather feels premium and the shine is amazing. Delivered in 3 days.' },
      { name: 'Bilal K.', city: 'Islamabad', rating: 5, text: 'Looks exactly like the pictures, very well made. Stitching is tight and clean. Will order again for sure.' },
      { name: 'Usman T.', city: 'Peshawar', rating: 5, text: 'Asli Charsadwal feel hai. Bahut achi quality hai, comfortable bhi hain. Highly recommend.' },
    ],
  },
  {
    slug: 'signature-dark-brown',
    name: 'Signature - Dark Brown',
    origin: 'Charsadda · KPK',
    price: 4499,
    badge: 'New',
    description: 'Finished in a rich Maltai Rang brown, a warm, orange-like brown tone. One of our most loved colourways, crafted from the most premium quality leather for a chappal that is truly built to last.',
    sizes: SIZES,
    video: '/images/products/signature-brown-video.mp4',
    images: ['/images/products/signature-brown-a.jpg', '/images/products/signature-brown-b.jpg', '/images/products/signature-brown-c.jpg'],
    status: 'active',
    sortOrder: 2,
    reviews: [
      { name: 'Faisal M.', city: 'Karachi', rating: 5, text: 'The colour is even better in person. Quality leather, very sturdy build.' },
      { name: 'Tariq A.', city: 'Rawalpindi', rating: 5, text: 'Gifted this to my father and he loved it. Looks expensive, feels premium. Great value for money.' },
      { name: 'Zain H.', city: 'Multan', rating: 5, text: 'Very well made, shine on the leather is great. Packaging was also neat. COD worked smoothly.' },
    ],
  },
  {
    slug: 'classic-charsadwal-dark-brown',
    name: 'Classic Charsadwal — Dark Brown',
    origin: 'Charsadda · KPK',
    price: 3799,
    badge: '',
    description: 'The original handstitched Charsadwal in rich Dark Brown, made from the finest leather with a warm, deep tone and lasting shine. Light, breathable, and built to last.',
    sizes: SIZES,
    video: '/images/products/classic-brown-video.mp4',
    images: ['/images/products/classic-brown-a.jpg', '/images/products/classic-brown-b.jpg', '/images/products/classic-brown-c.jpg'],
    status: 'active',
    sortOrder: 3,
    reviews: [
      { name: 'Hassan K.', city: 'Peshawar', rating: 5, text: 'The dark brown colour is stunning in person. Leather quality is top notch.' },
      { name: 'Adnan S.', city: 'Lahore', rating: 5, text: 'Bought for Eid and got so many compliments. The stitching is perfect.' },
      { name: 'Imran Q.', city: 'Islamabad', rating: 5, text: 'Classic feel with great quality. Comfortable from day one.' },
    ],
  },
  {
    slug: 'dir-cap',
    name: 'Dir Cap',
    origin: 'Dir · KPK',
    price: 1200,
    badge: '',
    description: 'Handwoven wool Pakol from Dir, the iconic cap of the mountains. Warm, timeless, and a mark of Pashtun identity.',
    sizes: [],
    video: '',
    images: ['/images/products/dir-pakol-cap.jpg'],
    status: 'coming_soon',
    sortOrder: 4,
    reviews: [
      { name: 'Shahid N.', city: 'Peshawar', rating: 5, text: 'Classic pakol, very well made. Wool quality is thick and warm.' },
      { name: 'Arif G.', city: 'Islamabad', rating: 5, text: 'Bought it as a gift and the recipient was very happy. Authentic look and feel.' },
      { name: 'Junaid B.', city: 'Abbottabad', rating: 5, text: 'Finally a proper Pakol available online. Fits well and looks great.' },
    ],
  },
];
