export const MARTIAL_ARTS_STYLES = [
  'Shotokan Karate',
  'Kung Fu',
  'Kalaripayattu (Kalari)',
  'Brazilian Jiu-Jitsu (BJJ)',
  'Fitness',
  'Muay Thai',
  'Taekwondo',
  'Judo',
  'Kickboxing',
  'Mixed Martial Arts (MMA)',
  'Kenjutsu / Kobudo',
];

export const BATCHES = [
  'Morning Warriors (07:00 AM - 08:00 AM)',
  'Kids Beginners (04:30 PM - 05:30 PM)',
  'Kids Advanced (05:30 PM - 06:30 PM)',
  'Teens & Adults (06:30 PM - 07:30 PM)',
  'Ladies Only Dojo (07:30 PM - 08:30 PM)',
  'Black Belt & Sparring (08:30 PM - 09:30 PM)',
];

export const SUBSCRIPTION_PACKAGES = [
  { name: '1 Month Package', months: 1, defaultFee: 350 },
  { name: '3 Month Package', months: 3, defaultFee: 900 },
  { name: '6 Month Package', months: 6, defaultFee: 1500 },
  { name: '1 Year Package', months: 12, defaultFee: 2500 },
];

export const FEE_PAYMENT_TYPES = [
  '1 Month Package',
  '3 Month Package',
  '6 Month Package',
  '1 Year Package',
  'Attendance Count Package',
];

export const ALL_FEE_PAYMENT_TYPES = [
  'Monthly Package',
  ...FEE_PAYMENT_TYPES,
];

export const getPackageMonths = (feePaymentType) => {
  const match = SUBSCRIPTION_PACKAGES.find((p) => p.name === feePaymentType);
  if (match) return match.months;
  return 1;
};

export const getPackageDefaultFee = (feePaymentType) => {
  const match = SUBSCRIPTION_PACKAGES.find((p) => p.name === feePaymentType);
  return match ? match.defaultFee : null;
};

export const PAYMENT_METHODS = ['Cash', 'Card', 'Bank Transfer', 'Online Transfer'];
