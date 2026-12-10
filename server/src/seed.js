import 'dotenv/config';
import { connectDB } from './config/db.js';
import Product from './models/Product.js';
import SiteConfig from './models/SiteConfig.js';
import { INITIAL_PRODUCTS, INITIAL_CONFIG } from './data/seedData.js';

async function seed() {
  const ok = await connectDB();
  if (!ok) {
    console.log('[Seed] MongoDB not connected. Local JSON store is already pre-seeded.');
    process.exit(0);
  }

  for (const prod of INITIAL_PRODUCTS) {
    const { _id, ...rest } = prod;
    await Product.findOneAndUpdate({ slug: rest.slug }, rest, { upsert: true, new: true });
  }

  await SiteConfig.findOneAndUpdate({ key: 'main' }, INITIAL_CONFIG, { upsert: true, new: true });

  console.log('[Seed] MongoDB seeded with ALLIE product catalog & config.');
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});

