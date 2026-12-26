export const DEFAULT_DEPARTMENTS = [
  {
    id: 'attar',
    tag: '01 / ATTAR · AVAILABLE',
    title: 'ALLIE Attar',
    desc: 'Alcohol-free pure concentrated attar oils aged in dark glass with oud, amber, and saffron.',
    image:
      'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=90',
    filterKey: 'perfume',
    route: '',
    comingSoon: false,
    visible: true,
  },
  {
    id: 'scent',
    tag: '02 / SCENT · AVAILABLE',
    title: 'ALLIE Scent',
    desc: 'Signature Eau de Parfum & Extrait sprays crafted for clean projection and lasting aura.',
    image: '/allie-mystery-perfume.jpeg',
    filterKey: 'perfume',
    route: '',
    comingSoon: false,
    visible: true,
  },
  {
    id: 'shoe',
    tag: '03 / SHOE · COMING SOON',
    title: 'ALLIE Shoe',
    desc: 'Sculpted high-tops, monolithic boots, and zero-gravity runners in obsidian and emerald.',
    image: '/allie-shoes-verdant.jpeg',
    filterKey: 'shoes',
    route: '/shoe',
    comingSoon: true,
    visible: true,
  },
  {
    id: 'tshirt',
    tag: '04 / T-SHIRT · COMING SOON',
    title: 'ALLIE T-Shirt',
    desc: '420 GSM studio-washed heavyweight tees and minimal architectural everyday wear.',
    image:
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=90',
    filterKey: 'apparel',
    route: '/t-shirt',
    comingSoon: true,
    visible: true,
  },
];

export const DEFAULT_LAYOUT_SETTINGS = {
  showHeroSection: true,
  showCollectionSection: true,
  showDepartmentsSection: true,
  showValuesSection: true,
  showNotifySection: true,
  collectionColumns: 3,
  departmentsColumns: 2,
  departmentsLabel: 'ALLIE DEPARTMENTS',
  departmentsTitle: 'ATTAR · SCENT · SHOE · T-SHIRT',
  departmentsSubtitle: 'Four signature divisions crafted under one luminous studio aesthetic.',
  departments: DEFAULT_DEPARTMENTS,
};

export function mergeLayoutSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const savedDepts = Array.isArray(src.departments) ? src.departments : [];
  const mergedDepts = DEFAULT_DEPARTMENTS.map((def) => {
    const match = savedDepts.find((d) => d && d.id === def.id);
    return match ? { ...def, ...match } : def;
  });

  return {
    ...DEFAULT_LAYOUT_SETTINGS,
    ...src,
    collectionColumns: Number(src.collectionColumns) || 3,
    departmentsColumns: Number(src.departmentsColumns) || 2,
    departments: mergedDepts,
  };
}

