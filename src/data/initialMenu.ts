import { CategoryInfo, Product, ReviewTemplate, TableItem } from '../types';

export const INITIAL_CATEGORIES: CategoryInfo[] = [
  {
    id: 'combo',
    name: 'Combo',
    badge: 'Best Value',
    description: 'Handpicked value pairings combining our favorite pizzas, burgers, shakes, and scoops.',
    image: '/images/assets/combo.png',
    accentColor: 'peach',
    sortOrder: 0,
  },
  {
    id: 'pizza',
    name: 'Pizza',
    badge: 'R8 • 8 Inch',
    description: 'Hand-stretched golden crust baked fresh with rich mozzarella and signature house sauces.',
    image: '/images/assets/pizza-board.webp',
    accentColor: 'peach',
    sortOrder: 1,
  },
  {
    id: 'double-topping-pizza',
    name: 'Double Topping Pizza',
    badge: 'Loaded Duo',
    description: 'Two vibrant garden toppings paired generously over melted cheese and tangy tomato base.',
    image: '/images/assets/pizza.webp',
    accentColor: 'blue',
  },
  {
    id: 'single-topping-pizza',
    name: 'Single Topping Pizza',
    badge: 'Classic Pick',
    description: 'Simple, crisp, and satisfying — pick your favorite fresh topping on our signature 8-inch base.',
    image: '/images/assets/pizza-green.webp',
    accentColor: 'lavender',
  },
  {
    id: 'veg-burger',
    name: 'Veg Burger',
    badge: 'Crispy & Cheesy',
    description: 'Toasted sesame buns stacked with crunchy patties, melted cheese slices, and zesty house sauces.',
    image: '/images/assets/burger.webp',
    accentColor: 'blue',
  },
  {
    id: 'non-veg-burger',
    name: 'Non-Veg Burger',
    badge: 'Juicy Chicken',
    description: 'Tender spiced chicken fillets layered with crisp lettuce, signature sauces, and warm buns.',
    image: '/images/assets/burger-board.webp',
    accentColor: 'peach',
  },
  {
    id: 'maggie',
    name: 'Maggie',
    badge: 'Hot Bowls',
    description: 'Steaming cafe-style masala Maggie cooked to comfort perfection with cheese, spice, or omelet.',
    image: '/images/assets/maggie-full.png',
    accentColor: 'lavender',
  },
  {
    id: 'sandwich',
    name: 'Sandwich',
    badge: 'Veg Grilled',
    description: 'Golden butter-grilled sandwiches stuffed with creamy cheese, sweet corn, paneer, or chocolate.',
    image: '/images/assets/sandwich.webp',
    accentColor: 'blue',
  },
  {
    id: 'pasta',
    name: 'Pasta',
    badge: 'Creamy & Rich',
    description: 'Al dente penne tossed in velvety Alfredo, tangy Arrabbiata, herby Pesto, or signature Pink Mix.',
    image: '/images/assets/pasta.webp',
    accentColor: 'peach',
  },
  {
    id: 'fries',
    name: 'Fries',
    badge: 'Golden Crunch',
    description: 'Crisp golden potato fries dusted with classic sea salt, fiery peri-peri, or indulgent Cadd-B.',
    image: '/images/assets/fries-realistic.png',
    accentColor: 'blue',
  },
  {
    id: 'milkshake',
    name: 'Milkshake',
    badge: 'Thick & Chilled',
    description: 'Velvety thick shakes blended with real fruit crushes, KitKat crunch, Oreo cookies, and cocoa.',
    image: '/images/assets/shake.webp',
    accentColor: 'lavender',
  },
  {
    id: 'ice-cream',
    name: 'Ice-Cream',
    badge: 'Sweet Scoops',
    description: 'Chilled, creamy scoops of classic Butter Scotch, rich Chocolate, and smooth Vanilla.',
    image: '/images/assets/icecream-cup.webp',
    accentColor: 'peach',
  },
  {
    id: 'coolers',
    name: 'Hot and Cold Coffee',
    badge: 'Coffee & Chillers',
    description: 'Signature blended cold coffees, hot brews, crush blends, and ice-cream coffee floats.',
    image: '/images/assets/cooler.webp',
    accentColor: 'blue',
  },
  {
    id: 'cold-drinks',
    name: 'Cold Drinks',
    badge: 'Chilled Fizz',
    description: 'Ice-cold aerated soft drinks, fizzy coolers, fresh lime sodas, and instant refreshers.',
    image: '/images/assets/cold-drinks.png',
    accentColor: 'blue',
  },
  {
    id: 'mastani',
    name: 'Mastani',
    badge: 'Pune Style',
    description: 'Rich royal dessert-drink layered with luscious pulp, thick milk, ice cream scoop, and toppings.',
    image: '/images/assets/mastani.webp',
    accentColor: 'peach',
  },
  {
    id: 'egg-items',
    name: 'Egg Items',
    badge: 'Eggthones',
    description: 'Freshly whisked fluffy omelets and spiced street-style double egg bhurji served piping hot.',
    image: '/images/assets/egg.webp',
    accentColor: 'lavender',
  },
  {
    id: 'water-bottle',
    name: 'Water Bottle',
    badge: 'Chilled Bisleri',
    description: 'Sealed pure mineral water bottles available in handy 500ml and 1000ml sizes.',
    image: '/images/assets/water.webp',
    accentColor: 'blue',
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  // COMBO MEALS (10 Items — editable in Admin)
  { id: 'cmb-01', categoryId: 'combo', name: 'Double Cheese Pizza + Chocolate Ice-Cream', price: 199, dietary: 'veg', available: true },
  { id: 'cmb-02', categoryId: 'combo', name: 'Veg Margarita Pizza + Thick Cold Coffee', price: 189, dietary: 'veg', available: true },
  { id: 'cmb-03', categoryId: 'combo', name: 'Simple Veg Pizza + Mango Milkshake', price: 215, dietary: 'veg', available: true },
  { id: 'cmb-04', categoryId: 'combo', name: 'Aloo Patty Burger + Salted Fries + Coke', price: 139, dietary: 'veg', available: true },
  { id: 'cmb-05', categoryId: 'combo', name: 'Veg Cheese Burger + Peri Peri Fries', price: 145, dietary: 'veg', available: true },
  { id: 'cmb-06', categoryId: 'combo', name: 'Veg Cheese Grilled Sandwich + Cold Coffee', price: 115, dietary: 'veg', available: true },
  { id: 'cmb-07', categoryId: 'combo', name: 'White Pasta + Salted Fries + Sprite', price: 189, dietary: 'veg', available: true },
  { id: 'cmb-08', categoryId: 'combo', name: 'Cheese Maggie + Oreo Milkshake', price: 125, dietary: 'veg', available: true },
  { id: 'cmb-09', categoryId: 'combo', name: 'Classic Chicken Burger + Peri Peri Fries + Pepsi', price: 189, dietary: 'non-veg', available: true },
  { id: 'cmb-10', categoryId: 'combo', name: 'Paneer Deluxe Pizza + 2x Chocolate Ice-Cream', price: 299, dietary: 'veg', available: true },

  // PIZZA (R8)
  { id: 'pz-01', categoryId: 'pizza', name: 'Veg Margarita', price: 149, dietary: 'veg', available: true },
  { id: 'pz-02', categoryId: 'pizza', name: 'Double Cheese', price: 159, dietary: 'veg', available: true },
  { id: 'pz-03', categoryId: 'pizza', name: 'Corn Cheese', price: 159, dietary: 'veg', available: true },
  { id: 'pz-04', categoryId: 'pizza', name: 'Simple Veg', price: 159, dietary: 'veg', available: true },
  { id: 'pz-05', categoryId: 'pizza', name: 'Mexican', price: 199, dietary: 'veg', available: true },
  { id: 'pz-06', categoryId: 'pizza', name: 'Classic', price: 199, dietary: 'veg', available: true },
  { id: 'pz-07', categoryId: 'pizza', name: 'Schezwan', price: 199, dietary: 'veg', available: true },
  { id: 'pz-08', categoryId: 'pizza', name: 'Chocolate', price: 189, dietary: 'veg', available: true },
  { id: 'pz-09', categoryId: 'pizza', name: 'Carnival', price: 199, dietary: 'veg', available: true },
  { id: 'pz-10', categoryId: 'pizza', name: 'Jamaican', price: 199, dietary: 'veg', available: true },
  { id: 'pz-11', categoryId: 'pizza', name: 'Farmhouse', price: 199, dietary: 'veg', available: true },
  { id: 'pz-12', categoryId: 'pizza', name: 'Mushroom Chilli', price: 189, dietary: 'veg', available: true },
  { id: 'pz-13', categoryId: 'pizza', name: 'Cream Cheese', price: 189, dietary: 'veg', available: true },
  { id: 'pz-14', categoryId: 'pizza', name: 'Veg Spicy Fusion', price: 189, dietary: 'veg', available: true },
  { id: 'pz-15', categoryId: 'pizza', name: 'Veg Feradise', price: 199, dietary: 'veg', available: true },
  { id: 'pz-16', categoryId: 'pizza', name: 'Paneer Deluxe Veg', price: 219, dietary: 'veg', available: true },
  { id: 'pz-17', categoryId: 'pizza', name: 'Tikka Paneer', price: 219, dietary: 'veg', available: true },
  { id: 'pz-18', categoryId: 'pizza', name: 'Fiery Paneer', price: 219, dietary: 'veg', available: true },
  { id: 'pz-19', categoryId: 'pizza', name: 'Tandoori Paneer', price: 219, dietary: 'veg', available: true },
  { id: 'pz-20', categoryId: 'pizza', name: 'Peri-Peri', price: 219, dietary: 'veg', available: true },
  { id: 'pz-21', categoryId: 'pizza', name: 'Butter Garlic Paneer', price: 229, dietary: 'veg', available: true },
  { id: 'pz-22', categoryId: 'pizza', name: 'Butter Garlic', price: 219, dietary: 'veg', available: true },
  { id: 'pz-23', categoryId: 'pizza', name: 'Mushroom', price: 229, dietary: 'veg', available: true },
  { id: 'pz-24', categoryId: 'pizza', name: 'Chief Special', price: 229, dietary: 'veg', available: true },
  { id: 'pz-25', categoryId: 'pizza', name: 'Special Doubleseat', price: 269, dietary: 'veg', available: true },
  { id: 'pz-26', categoryId: 'pizza', name: 'Regular Doubleseat', price: 249, dietary: 'veg', available: true },
  { id: 'pz-27', categoryId: 'pizza', name: 'Jamaican Paneer', price: 229, dietary: 'veg', available: true },

  // DOUBLE TOPPING PIZZA
  { id: 'dt-01', categoryId: 'double-topping-pizza', name: 'Tomato & Corn', price: 179, dietary: 'veg', available: true },
  { id: 'dt-02', categoryId: 'double-topping-pizza', name: 'Jalapeno & Black Olives', price: 179, dietary: 'veg', available: true },
  { id: 'dt-03', categoryId: 'double-topping-pizza', name: 'Onion & Capsicum', price: 179, dietary: 'veg', available: true },
  { id: 'dt-04', categoryId: 'double-topping-pizza', name: 'Mushroom & Red Paprika', price: 179, dietary: 'veg', available: true },

  // SINGLE TOPPING PIZZA
  {
    id: 'st-01',
    categoryId: 'single-topping-pizza',
    name: 'Single Topping Pizza',
    price: 149,
    dietary: 'veg',
    available: true,
    variants: ['Onion', 'Capsicum', 'Tomato', 'Corn'],
  },

  // UPGRADE YOUR PIZZA
  { id: 'pu-01', categoryId: 'pizza-upgrade', name: 'Cheese Burst', price: 50, dietary: 'veg', available: true },
  { id: 'pu-02', categoryId: 'pizza-upgrade', name: 'Extra Cheese', price: 30, dietary: 'veg', available: true },
  { id: 'pu-03', categoryId: 'pizza-upgrade', name: 'Choice Topping', price: 30, dietary: 'veg', available: true },
  { id: 'pu-04', categoryId: 'pizza-upgrade', name: 'Dip', price: 20, dietary: 'veg', available: true },

  // VEG BURGERS
  { id: 'vb-01', categoryId: 'veg-burger', name: 'Aloo Patty Burger', price: 49, dietary: 'veg', available: true },
  { id: 'vb-02', categoryId: 'veg-burger', name: 'Veg Supreme Burger', price: 59, dietary: 'veg', available: true },
  { id: 'vb-03', categoryId: 'veg-burger', name: 'Veg Cheese Burger', price: 75, dietary: 'veg', available: true },
  { id: 'vb-04', categoryId: 'veg-burger', name: 'Schezwan Burger', price: 59, dietary: 'veg', available: true },
  { id: 'vb-05', categoryId: 'veg-burger', name: 'Mexican Burger', price: 59, dietary: 'veg', available: true },
  { id: 'vb-06', categoryId: 'veg-burger', name: 'Mexican Cheese Burger', price: 69, dietary: 'veg', available: true },
  { id: 'vb-07', categoryId: 'veg-burger', name: 'Cheese Grilled Burger', price: 89, dietary: 'veg', available: true },
  { id: 'vb-08', categoryId: 'veg-burger', name: 'Paneer Cheese Burger', price: 109, dietary: 'veg', available: true },
  { id: 'vb-09', categoryId: 'veg-burger', name: 'Maharaja Burger', price: 109, dietary: 'veg', available: true },

  // NON-VEG BURGERS
  { id: 'nvb-01', categoryId: 'non-veg-burger', name: 'Classic Chicken Burger', price: 89, dietary: 'non-veg', available: true },
  { id: 'nvb-02', categoryId: 'non-veg-burger', name: 'Schezwan Chicken Burger', price: 89, dietary: 'non-veg', available: true },
  { id: 'nvb-03', categoryId: 'non-veg-burger', name: 'Peri-Peri Chicken Burger', price: 119, dietary: 'non-veg', available: true },
  { id: 'nvb-04', categoryId: 'non-veg-burger', name: 'Mexican Chicken Burger', price: 119, dietary: 'non-veg', available: true },

  // MAGGIE
  { id: 'mg-01', categoryId: 'maggie', name: 'Plain Maggie', price: 40, dietary: 'veg', available: true },
  { id: 'mg-02', categoryId: 'maggie', name: 'Cheese Maggie', price: 50, dietary: 'veg', available: true },
  { id: 'mg-03', categoryId: 'maggie', name: 'Spicy Maggie', price: 50, dietary: 'veg', available: true },
  { id: 'mg-04', categoryId: 'maggie', name: 'Omlet Maggie', price: 60, dietary: 'egg', available: true },

  // SANDWICH (VEG)
  { id: 'sw-01', categoryId: 'sandwich', name: 'Veg Cheese Grilled', price: 69, dietary: 'veg', available: true },
  { id: 'sw-02', categoryId: 'sandwich', name: 'Corn Cheese', price: 69, dietary: 'veg', available: true },
  { id: 'sw-03', categoryId: 'sandwich', name: 'Corn Mushroom Cheese', price: 79, dietary: 'veg', available: true },
  { id: 'sw-04', categoryId: 'sandwich', name: 'Chocolate Sandwich', price: 69, dietary: 'veg', available: true },
  { id: 'sw-05', categoryId: 'sandwich', name: 'Mayo Spicy Grilled', price: 69, dietary: 'veg', available: true },
  { id: 'sw-06', categoryId: 'sandwich', name: 'Paneer Grilled', price: 79, dietary: 'veg', available: true },
  { id: 'sw-07', categoryId: 'sandwich', name: 'Schezwan Grilled', price: 69, dietary: 'veg', available: true },
  { id: 'sw-08', categoryId: 'sandwich', name: 'Grilled Cheese Paneer & Corn Sandwich', price: 85, dietary: 'veg', available: true },
  { id: 'sw-09', categoryId: 'sandwich', name: 'Special Sandwich', price: 99, dietary: 'veg', available: true },

  // PASTAS
  { id: 'ps-01', categoryId: 'pasta', name: 'White Pasta', price: 99, dietary: 'veg', available: true },
  { id: 'ps-02', categoryId: 'pasta', name: 'Red Pasta', price: 99, dietary: 'veg', available: true },
  { id: 'ps-03', categoryId: 'pasta', name: 'Pesto Pasta', price: 99, dietary: 'veg', available: true },
  { id: 'ps-04', categoryId: 'pasta', name: 'Mix Pasta', price: 99, dietary: 'veg', available: true },

  // FRIES
  { id: 'fr-01', categoryId: 'fries', name: 'Salted Fries', price: 69, dietary: 'veg', available: true },
  { id: 'fr-02', categoryId: 'fries', name: 'Peri Peri Fries', price: 79, dietary: 'veg', available: true },
  { id: 'fr-03', categoryId: 'fries', name: "Cadd'B", price: 70, dietary: 'veg', available: true },

  // MILKSHAKES
  { id: 'ms-01', categoryId: 'milkshake', name: 'Mango Milkshake', price: 69, dietary: 'beverage', available: true },
  { id: 'ms-02', categoryId: 'milkshake', name: 'Strawberry Milkshake', price: 69, dietary: 'beverage', available: true },
  { id: 'ms-03', categoryId: 'milkshake', name: 'Black Currant Milkshake', price: 69, dietary: 'beverage', available: true },
  { id: 'ms-04', categoryId: 'milkshake', name: 'KitKat Milkshake', price: 79, dietary: 'beverage', available: true },
  { id: 'ms-05', categoryId: 'milkshake', name: 'Oreo Milkshake', price: 79, dietary: 'beverage', available: true },
  { id: 'ms-06', categoryId: 'milkshake', name: 'Chocolate Milkshake', price: 79, dietary: 'beverage', available: true },

  // ICE-CREAM
  { id: 'ic-01', categoryId: 'ice-cream', name: 'Butter Scotch', price: 49, dietary: 'veg', available: true },
  { id: 'ic-02', categoryId: 'ice-cream', name: 'Chocolate Ice-Cream', price: 49, dietary: 'veg', available: true },
  { id: 'ic-03', categoryId: 'ice-cream', name: 'Vanilla Ice-Cream', price: 49, dietary: 'veg', available: true },

  // COOLERS -> HOT AND COLD COFFEE
  { id: 'cl-01', categoryId: 'coolers', name: 'Thick Cold Coffee', price: 49, dietary: 'beverage', available: true },
  { id: 'cl-02', categoryId: 'coolers', name: 'Thick Cold Coffee With Crush', price: 59, dietary: 'beverage', available: true },
  { id: 'cl-03', categoryId: 'coolers', name: 'Cold Coffee With Ice-Cream', price: 79, dietary: 'beverage', available: true },
  { id: 'cl-04', categoryId: 'coolers', name: "Nirvana's Special Cold Coffee", price: 69, dietary: 'beverage', available: true },

  // COLD DRINKS (10 Items — editable in Admin)
  { id: 'cd-01', categoryId: 'cold-drinks', name: 'Coca-Cola (Chilled)', price: 30, dietary: 'beverage', available: true },
  { id: 'cd-02', categoryId: 'cold-drinks', name: 'Sprite (Lemon Lime)', price: 30, dietary: 'beverage', available: true },
  { id: 'cd-03', categoryId: 'cold-drinks', name: 'Thums Up', price: 30, dietary: 'beverage', available: true },
  { id: 'cd-04', categoryId: 'cold-drinks', name: 'Pepsi', price: 30, dietary: 'beverage', available: true },
  { id: 'cd-05', categoryId: 'cold-drinks', name: 'Mountain Dew', price: 30, dietary: 'beverage', available: true },
  { id: 'cd-06', categoryId: 'cold-drinks', name: 'Fanta Orange', price: 30, dietary: 'beverage', available: true },
  { id: 'cd-07', categoryId: 'cold-drinks', name: 'Limca', price: 30, dietary: 'beverage', available: true },
  { id: 'cd-08', categoryId: 'cold-drinks', name: 'Fresh Lime Soda (Sweet / Salted)', price: 45, dietary: 'beverage', available: true },
  { id: 'cd-09', categoryId: 'cold-drinks', name: 'Masala Jeera Soda', price: 45, dietary: 'beverage', available: true },
  { id: 'cd-10', categoryId: 'cold-drinks', name: 'Virgin Mint Mojito', price: 79, dietary: 'beverage', available: true },

  // MASTANI
  { id: 'mt-01', categoryId: 'mastani', name: 'Mango Mastani', price: 89, dietary: 'beverage', available: true },
  { id: 'mt-02', categoryId: 'mastani', name: 'Chocolate Mastani', price: 89, dietary: 'beverage', available: true },
  { id: 'mt-03', categoryId: 'mastani', name: 'Strawberry Mastani', price: 89, dietary: 'beverage', available: true },
  { id: 'mt-04', categoryId: 'mastani', name: 'Pineapple Mastani', price: 89, dietary: 'beverage', available: true },

  // EGGTHONES (EGG ITEMS)
  { id: 'eg-01', categoryId: 'egg-items', name: 'Single Omlet', price: 49, dietary: 'egg', available: true },
  { id: 'eg-02', categoryId: 'egg-items', name: 'Double Omlet', price: 60, dietary: 'egg', available: true },
  { id: 'eg-03', categoryId: 'egg-items', name: 'Double Egg Bhurji', price: 60, dietary: 'egg', available: true },

  // WATER BOTTLE
  { id: 'wb-01', categoryId: 'water-bottle', name: 'Water Bottle 500ml', price: 10, dietary: 'beverage', available: true },
  { id: 'wb-02', categoryId: 'water-bottle', name: 'Water Bottle 1000ml', price: 20, dietary: 'beverage', available: true },
];

// Deterministic non-guessable table tokens for the initial 20 tables (prevent URL table tampering)
const PRE_SEEDED_TOKENS = [
  'cn_8k4m2p9x', 'cn_3v7n5q1z', 'cn_9w2r6t4y', 'cn_5h8j3b7d', 'cn_2c6f9g1m',
  'cn_7p4s8v2k', 'cn_4x9z3n6w', 'cn_6t1y5r8h', 'cn_1b7d4j9c', 'cn_8f3g6m2p',
  'cn_5q9k2v7s', 'cn_3w6x8z4n', 'cn_9r1t5h7y', 'cn_4j8c3b6d', 'cn_2m7p9f1g',
  'cn_6v4s2k8q', 'cn_8n3w7x5z', 'cn_1y9r6t2h', 'cn_7d5j8c3b', 'cn_3g2m4p9f',
];

export const INITIAL_TABLES: TableItem[] = PRE_SEEDED_TOKENS.map((token, idx) => ({
  id: `table-${idx + 1}`,
  tableNumber: idx + 1,
  label: `Table ${String(idx + 1).padStart(2, '0')}`,
  capacity: idx % 4 === 0 ? 6 : 4,
  qrToken: token,
  status: 'available',
  activeOrderIds: [],
}));

export const REVIEW_TEMPLATES: ReviewTemplate[] = [
  {
    id: 'rev-01',
    category: 'Pizza & Cheese',
    headline: 'Freshly Baked Pizzas & Calm Ambience',
    message:
      'Had an amazing time at Cafe Nirvana near Govt Ayurvedic College, Dharashiv! The cheese burst pizza was freshly baked with generous toppings, and the ambience is super peaceful. Ordering right from the table QR made everything quick and effortless.',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-02',
    category: 'Coffee & Shakes',
    headline: 'Chilled Shakes & Cozy Vibe',
    message:
      'One of the best spots in Dharashiv to chill with friends! Loved the cold coffee and thick milkshakes at Cafe Nirvana. Clean seating, great music, and very polite staff. Definitely coming back soon!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-03',
    category: 'Fast Service',
    headline: 'Super Quick Table QR Ordering',
    message:
      'Really impressed by the fast service at Cafe Nirvana! Just scanned the QR on our table, placed our order, and got hot food served within 15 minutes. No waiting in queues — super convenient and tasty!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-04',
    category: 'Hangout Spot',
    headline: 'Favorite Student Hangout in Dharashiv',
    message:
      'Cafe Nirvana is our go-to hangout place in Dharashiv. Pocket-friendly menu, super hygienic kitchen, and awesome burgers & fries. Loved the relaxing vibe and prompt table service!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-05',
    category: 'Taste & Quality',
    headline: 'Delicious Snacks Every Time',
    message:
      'Every bite at Cafe Nirvana tastes fresh and delicious! Tried their sandwiches, peri-peri fries, and coolers — everything was perfectly prepared and served hot. Highly recommend this cafe!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-06',
    category: 'Maggie & Pasta',
    headline: 'Comfort Food Done Right',
    message:
      'Best comfort food in town! The cheese Maggie and creamy pasta at Cafe Nirvana hit the spot every single time. Neat place, warm hospitality, and super smooth table ordering.',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-07',
    category: 'Burgers & Fries',
    headline: 'Crispy Burgers & Golden Fries',
    message:
      'Loved the burgers and loaded fries at Cafe Nirvana! Everything tasted freshly made, not oily at all, and portions are great for the price. Easy 5 stars from me!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-08',
    category: 'Ambience & Hygiene',
    headline: 'Clean, Aesthetic & Peaceful Cafe',
    message:
      'Such a pleasant, neat, and aesthetic cafe near Govt Ayurvedic College. Cafe Nirvana has great lighting, comfortable seating, complimentary Wi-Fi, and delicious snacks. A must-visit!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-09',
    category: 'Double Topping Pizza',
    headline: 'Loaded Toppings & Soft Crust',
    message:
      'If you crave a proper loaded pizza in Dharashiv, visit Cafe Nirvana! Soft crust, rich cheese pull, and fresh veggies. The staff was attentive and served our table quickly.',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-10',
    category: 'Coolers & Mastani',
    headline: 'Refreshing Coolers & Ice Cream',
    message:
      'Stopped by Cafe Nirvana on a warm afternoon and loved their chilled coolers and Mastani. Refreshing flavors, generous scoops, and a super relaxing place to unwind!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-11',
    category: 'Group Hangout',
    headline: 'Great Place for Friends & Groups',
    message:
      'Came to Cafe Nirvana with my group of friends — everyone loved being able to add dishes from our seats onto the same table bill! Great food, zero confusion, and a lively yet calm vibe.',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-12',
    category: 'Value for Money',
    headline: 'Affordable Menu, Top Quality',
    message:
      'Great quality food at really reasonable prices! Cafe Nirvana offers everything from pizzas and pasta to shakes without burning a hole in your pocket. Truly worth visiting again.',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-13',
    category: 'Smart Cafe Experience',
    headline: 'Modern QR Menu & Hospitality',
    message:
      'Loved the smart QR ordering and one-tap water/waiter request at Cafe Nirvana! Makes dining super smooth while keeping the personal warmth of great cafe hospitality.',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-14',
    category: 'Evening Snacks',
    headline: 'Perfect Evening Chai & Snacks Vibe',
    message:
      'Cafe Nirvana is hands down one of the nicest spots for evening snacks in Dharashiv. Fresh food, clean tables, chilled drinks, and very welcoming staff!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-15',
    category: 'Sandwich & Grill',
    headline: 'Crispy Grilled Sandwiches',
    message:
      'Tried the grilled sandwiches and milkshake combo at Cafe Nirvana — crispy outside, flavorful filling inside, and served piping hot. Definitely a 5-star experience!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-16',
    category: 'Repeat Visit',
    headline: 'Consistent Taste Every Visit',
    message:
      'My repeat visits to Cafe Nirvana never disappoint. Consistent taste, quick preparation, and a lovely loyalty card perk for regulars. Easily my favorite cafe nearby!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-17',
    category: 'Study & Work',
    headline: 'Wi-Fi, Calm Music & Great Food',
    message:
      'Spent a super productive hour here with free guest Wi-Fi, calm ambience, and delicious bites. Cafe Nirvana balances chill vibes and quick service really well.',
    ctaLabel: 'Copy & Post on Google Maps',
  },
  {
    id: 'rev-18',
    category: 'Family Friendly',
    headline: 'Great for Friends & Family Alike',
    message:
      'Visited Cafe Nirvana with family and everyone enjoyed the menu — especially the pizzas, pasta, and ice cream. Very clean dining area and courteous team!',
    ctaLabel: 'Copy & Post on Google Maps',
  },
];
