// Prototype catalogue. In Phase 1 this comes from the store feed (product + price + stock APIs).
// `images` is optional: when a product has real cut-out photos, set
//   images: { front: '/img/{sku}/front.webp', back: '...', side: '...' }
// and the placeholder drawing is skipped for that product.

export const ZONES = [
  { id: 'store', label: 'Mağaza' },
  { id: 'kadin', label: 'Kadın' },
  { id: 'erkek', label: 'Erkek' },
  { id: 'denim', label: 'Denim' },
];

const TOP_SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const JEAN_SIZES = ['26', '27', '28', '29', '30', '31', '32'];
const MEN_JEAN_SIZES = ['29/32', '30/32', '31/32', '32/32', '33/32', '34/32'];

// stock: number per size, 0 = sold out
const p = (sku, zone, type, name, color, colorName, price, salePrice, sizes, stock, extra = {}) =>
  ({ sku, zone, type, name, color, colorName, price, salePrice, sizes, stock, ...extra });

// Names, colours, prices and photos come from koton.com product pages (2 Dec 2026).
// Sizes and stock are still made up for the prototype; campaign prices are left empty.
const K = 'https://www.koton.com/';
export const PRODUCTS = [
  // Kadın rail
  p('kd-elbise-01', 'kadin', 'dress', 'Mandarin Yaka Kısa Kollu Mini Çiçekli Elbise', '#5a4a5e', 'Mor', 1699.99, null, TOP_SIZES, [3, 5, 0, 4, 2], { url: K + 'mandarin-qipao-yaka-dugmeli-slim-fit-kisa-kollu-mini-cicekli-elbise-mor-desenli-4229777-2/' }),
  p('kd-gomlek-02', 'kadin', 'shirt', 'Uzun Kollu Klasik Yaka Saten Gömlek', '#ecd9cf', 'Pembe', 1799.99, null, TOP_SIZES, [2, 6, 7, 3, 0], { url: K + 'uzun-kollu-klasik-yaka-dugmeli-saten-gomlek-gul-4176010-1/' }),
  p('kd-ceket-03', 'kadin', 'trench', 'Apoletli Kemerli Kruvaze Gabardin Trençkot', '#d6bd92', 'Kahve', 4499.99, null, TOP_SIZES, [1, 4, 4, 2, 1], { url: K + 'apoletli-cepli-kemerli-uzun-kollu-dugmeli-kruvaze-gabardin-trenckot-taba-4158892-1/' }),
  p('kd-sweat-04', 'kadin', 'hoodie', 'Suni Kürk Kapüşonlu Fermuarlı Sweatshirt', '#c9c9cb', 'Gri', 2699.99, null, TOP_SIZES, [5, 8, 8, 6, 3], { url: K + 'sardonlu-cepli-rahat-kalip-uzun-kollu-fermuarli-suni-kurk-kapusonlu-sweatshirt-gri-melanj-4236704-1/' }),
  p('kd-bluz-05', 'kadin', 'tee', 'Çizgili Uzun Kollu Arkası Baskılı Tişört', '#a9cde3', 'Mavi', 899.99, null, TOP_SIZES, [0, 3, 6, 5, 2], { url: K + 'pamuklu-rahat-kalip-cizgili-bisiklet-yaka-uzun-kollu-arkasi-baskili-tisort-mavi-cizgili-4221777-1/' }),
  p('kd-ceket-06', 'kadin', 'jacket', 'Yakası Şal Desenli Denim Ceket', '#26314f', 'Lacivert', 2599.99, null, TOP_SIZES, [2, 2, 3, 0, 0], { denim: true, url: K + 'cepli-rahat-kalip-dugmeli-uzun-kollu-yakasi-sal-desenli-denim-ceket-dark-indigo-4234589-1/' }),

  // Erkek rail
  p('er-tisort-01', 'erkek', 'tee', 'Basic Slim Fit Bisiklet Yaka Tişört', '#3a1c2a', 'Mor', 499.99, null, TOP_SIZES, [4, 9, 12, 8, 5], { url: K + 'pamuklu-kisa-kollu-bisiklet-yaka-basic-slim-fit-tisort-mor-4233785-1/' }),
  p('er-gomlek-02', 'erkek', 'shirt', 'Regular Fit Yarım İtalyan Yaka Gömlek', '#f4f4f2', 'Beyaz', 1199.99, null, TOP_SIZES, [0, 4, 6, 5, 3], { url: K + 'regular-fit-uzun-kollu-yarim-italyan-yaka-gomlek-beyaz-4155957-2/' }),
  p('er-sweat-03', 'erkek', 'sweat', 'Şardonlu Fermuarlı Yaka Sweatshirt', '#a7ad94', 'Gri', 1199.99, null, TOP_SIZES, [2, 5, 7, 4, 2], { url: K + 'sardonlu-regular-fit-uzun-kollu-fermuarli-yaka-sweatshirt-gri-4155152-1/' }),
  p('er-ceket-04', 'erkek', 'jacket', 'Gömlek Yaka Fitilli Kadife Ceket', '#b58a4f', 'Kahve', 3299.99, null, TOP_SIZES, [1, 3, 5, 3, 0], { url: K + 'pamuklu-cepli-uzun-kollu-gomlek-yaka-fermuarli-fitilli-kadife-ceket-taba-4243805-1/' }),
  p('er-mont-05', 'erkek', 'puffer', 'Dik Yaka Fitilli Kadife Şişme Mont', '#1b1b1d', 'Siyah', 3999.99, null, TOP_SIZES, [0, 2, 4, 3, 1], { url: K + 'dik-yaka-uzun-kollu-cepli-fermuarli-fitilli-kadife-kislik-sisme-mont-siyah-4143322/' }),
  p('er-sweat-06', 'erkek', 'hoodie', 'Kapüşonlu Fermuarlı Kanguru Cepli Sweatshirt', '#3b3f45', 'Siyah', 1299.99, null, TOP_SIZES, [3, 6, 6, 4, 2], { url: K + 'sardonlu-regular-fit-kapusonlu-fermuarli-uzun-kollu-kanguru-cepli-sweatshirt-antrasit-4155186-1/' }),

  // Denim wall
  p('dn-mom-01', 'denim', 'jeans', 'Yüksek Bel Mom Jean — Mom Slim Jean', '#4a6d9a', 'Lacivert', 1349.99, null, JEAN_SIZES, [2, 4, 5, 5, 3, 0, 1], { fit: 'mom', url: K + 'yuksek-bel-mom-jean-pantolon-mom-slim-jean-dark-indigo-4068810/' }),
  p('dn-wide-02', 'denim', 'jeans', 'Geniş Paça Kemerli Crop — Wide Leg Jeans', '#4a2a1c', 'Kahve', 1499.99, null, JEAN_SIZES, [1, 3, 4, 4, 2, 2, 0], { fit: 'wide', url: K + 'pamuklu-genis-paca-kemerli-crop-pantolon-wide-leg-jeans-kahve-4157995/' }),
  p('dn-skinny-03', 'denim', 'jeans', 'Skinny Push Up Fit Jean', '#4b4b4d', 'Gri', 1199.99, null, JEAN_SIZES, [3, 5, 6, 6, 4, 2, 2], { fit: 'skinny', url: K + 'pamuklu-normal-bel-dar-paca-cepli-skinny-push-up-denim-pantolon-skinny-push-up-fit-jean-gri-4190032/' }),
  p('dn-slim-04', 'denim', 'jeans', 'Slim Fit Jean — Brad Jean', '#18181a', 'Siyah', 1499.99, null, MEN_JEAN_SIZES, [2, 5, 6, 6, 4, 0], { fit: 'slim', url: K + 'pamuklu-normal-bel-cepli-slim-fit-jean-pantolon-brad-jean-siyah-4230990-2/' }),
  p('dn-straight-05', 'denim', 'jeans', 'Straight Fit Jean — Mark Jean', '#2c4a72', 'Lacivert', 1199.99, null, MEN_JEAN_SIZES, [0, 3, 4, 5, 3, 2], { fit: 'straight', url: K + 'normal-bel-cepli-pamuklu-straight-fit-jean-pantolon-mark-jean-indigo-4235115-2/' }),
  p('dn-baggy-06', 'denim', 'jeans', 'Loose Fit Jean — Steve Jean', '#263f66', 'Lacivert', 1499.99, null, MEN_JEAN_SIZES, [1, 2, 3, 3, 2, 1], { fit: 'wide', url: K + 'normal-bel-pamuklu-loose-fit-jean-pantolon-steve-jean-indigo-4158271/' }),
];

export const CATEGORY_LABEL = { kadin: 'Kadın', erkek: 'Erkek', denim: 'Denim' };

// "Kombini Dene" looks. Each look is a koton.com photo of a model wearing `main` (img/<main>/look.jpg).
// Only that product is pinned on the photo: the model is not wearing the suggested pieces,
// so they are listed as suggestions ("Önerilen") without a pin.
export const LOOKS = [
  { name: 'Şehir Klasiği', main: 'kd-ceket-03', pin: [57, 44], with: ['kd-gomlek-02', 'dn-mom-01'] },
  { name: 'Yumuşak Hafta Sonu', main: 'kd-sweat-04', pin: [50, 27], with: ['kd-bluz-05', 'dn-wide-02'] },
  { name: 'Denim Üstüne Denim', main: 'kd-ceket-06', pin: [40, 27], with: ['kd-gomlek-02', 'dn-skinny-03'] },
  { name: 'Kampüs', main: 'er-sweat-06', pin: [36, 30], with: ['er-tisort-01', 'dn-straight-05'] },
  { name: 'Kış Katmanı', main: 'er-mont-05', pin: [40, 25], with: ['er-sweat-03', 'dn-slim-04'] },
  { name: 'Akşam Planı', main: 'er-ceket-04', pin: [40, 27], with: ['er-gomlek-02', 'dn-baggy-06'] },
];

// "Sanal Deneme" (virtual try-on) demo jackets. The model plates and packshots in img/tryon/ are
// pre-rendered demo images: these four jackets are not koton.com products (no `url`).
// box = packshot crop in img/tryon/sheet.webp (x, y, width, height on the 2048×2048 sheet).
export const TRYON = [
  p('vt-alpine', 'erkek', 'puffer', 'Alpine Şişme Mont', '#c9d2d6', 'Buz Grisi', 2799.99, null, TOP_SIZES, [4, 6, 8, 6, 3], { demo: true, box: [134, 79, 760, 863], thumb: 'img/tryon/thumb-0.webp' }),
  p('vt-ridge', 'erkek', 'jacket', 'Ridge Polar Ceket', '#7c9a80', 'Adaçayı', 1599.99, null, TOP_SIZES, [4, 6, 8, 6, 3], { demo: true, box: [1138, 79, 790, 863], thumb: 'img/tryon/thumb-1.webp' }),
  p('vt-drift', 'erkek', 'jacket', 'Drift Yağmurluk', '#c8cacc', 'Açık Gri', 2199.99, null, TOP_SIZES, [4, 6, 8, 6, 3], { demo: true, box: [137, 1024, 748, 901], thumb: 'img/tryon/thumb-2.webp' }),
  p('vt-harbor', 'erkek', 'parka', 'Harbor Parka', '#1d2638', 'Lacivert', 3299.99, null, TOP_SIZES, [4, 6, 8, 6, 3], { demo: true, box: [1146, 1011, 776, 966], thumb: 'img/tryon/thumb-3.webp' }),
];

export const formatTRY = (n) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 }).format(n);
