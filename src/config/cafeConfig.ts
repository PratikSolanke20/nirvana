export const CAFE_CONFIG = {
  name: 'Cafe Nirvana',
  tagline: 'Enjoy the Taste in Every Bite',
  heroSubline: 'Order Right From Your Seat',
  address: 'Near Government Ayurvedic College, Dharashiv',
  phone: '9356300657',
  instagramHandle: '@cafenirvana_mh25',
  instagramUrl: 'https://www.instagram.com/cafenirvana_mh25/',
  googleMapsUrl:
    'https://www.google.com/maps/place/Cafe+Nirvana/@18.1636923,76.0519907,18z/data=!4m6!3m5!1s0x3bc5a3233e7ab07d:0xabedbf4a6918cb75!8m2!3d18.1636923!4d76.0532782!16s%2Fg%2F11nb4ltt5z?entry=ttu&g_ep=EgoyMDI2MTIwMi4wIKXMDSoASAFQAw%3D%3D',
  googleReviewUrl:
    'https://www.google.com/maps/place/Cafe+Nirvana/@18.1644523,76.0529939,17.66z/data=!4m6!3m5!1s0x3bc5a3233e7ab07d:0xabedbf4a6918cb75!8m2!3d18.1636923!4d76.0532782!16s%2Fg%2F11nb4ltt5z?entry=ttu&g_ep=EgoyMDI2MTIwMi4wIKXMDSoASAFQAw%3D%3D',
  googleReviewShortUrl: 'https://maps.google.com/?cid=12388768476277820277',
  gps: {
    lat: 18.163801,
    lng: 76.053433,
    maxDistanceMeters: 50,
  },
  wifi: {
    ssid: 'Airtel_Cafe Nirvana',
    password: 'Nirvana25',
  },
  takeawayFee: 10,
  orderPrepMinutes: 15,
  loyaltyTargetStamps: 9, // 9 paid orders -> 10th order is free!
  loyaltyTotalSlots: 10,
  printers: {
    printBridgeUrl: import.meta.env.VITE_PRINT_BRIDGE_URL || 'http://localhost:9100',
    kitchenPrinterIp: '192.168.1.251',
    kitchenPrinterModel: 'RP3200 plus',
    billingPrinterShareName: 'THERMAL',
  },
  adminAuth: {
    loginId: '9356300657',
    password: 'neeraj@cafe',
  },
  developer: {
    name: 'Pratik Solanke',
    whatsappUrl: 'https://wa.me/919405560764',
    linkedinUrl: 'https://www.linkedin.com/in/pratiksolanke20/',
  },
  backends: {
    // Live Client Database & Developer License Google Apps Script Web App URLs
    clientSheetScriptUrl:
      import.meta.env.VITE_CLIENT_APPS_SCRIPT_URL ||
      'https://script.google.com/macros/s/AKfycbysDny2HirV5X9a6aFZdHFhQH-yLG-5xMJOnQ3RgAjuifL8M6P4WaeA44lZNN8JBS1VLg/exec',
    developerLicenseScriptUrl:
      import.meta.env.VITE_LICENSE_APPS_SCRIPT_URL ||
      'https://script.google.com/macros/s/AKfycbzabCSh3B5iOX4dFFTQ8PUvTUiZy5ekIwJc7eyy-C9MOtjLX6i6wj0NWYX_XPhukoC_/exec',
    clientId: import.meta.env.VITE_CLIENT_ID || 'CAFE_NIRVANA_MH25',
  },
} as const;
