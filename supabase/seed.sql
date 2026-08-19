-- ---------------------------------------------------------------------------
-- techPlus demo catalogue
--
-- GENERATED FILE — edit scripts/catalog-data.mjs and run:
--   npm run seed:sql
--
-- Safe to run more than once: every statement upserts or skips duplicates.
-- Run it in the Supabase SQL editor, or with:
--   psql "$DATABASE_URL" -f supabase/seed.sql
-- ---------------------------------------------------------------------------

BEGIN;

-- 1. Categories -------------------------------------------------------------
INSERT INTO public.categories (name, slug, description, image_url, is_active) VALUES
  ('CPU', 'cpu', 'Desktop processors from Intel and AMD.', '/placeholders/cpu.svg', true),
  ('GPU', 'gpu', 'Graphics cards for gaming, creation and compute.', '/placeholders/gpu.svg', true),
  ('RAM', 'ram', 'DDR4 and DDR5 memory kits.', '/placeholders/ram.svg', true),
  ('Motherboards', 'motherboards', 'ATX, mATX and ITX boards for every socket.', '/placeholders/motherboards.svg', true),
  ('Storage', 'storage', 'NVMe SSDs, SATA drives and high-capacity HDDs.', '/placeholders/storage.svg', true),
  ('Power Supplies', 'power-supplies', 'Efficient, quiet, fully modular PSUs.', '/placeholders/power-supplies.svg', true),
  ('Cases', 'cases', 'Airflow-first chassis and showcase enclosures.', '/placeholders/cases.svg', true),
  ('Cooling', 'cooling', 'Air towers, AIO liquid coolers and fans.', '/placeholders/cooling.svg', true),
  ('Keys', 'keys', 'Operating system, software and game activation keys.', '/placeholders/keys.svg', true),
  ('Credit Cards', 'credit-cards', 'Prepaid store credit delivered as a digital code.', '/placeholders/credit-cards.svg', true),
  ('Discount Cards', 'discount-cards', 'Reusable discount codes for the techPlus store.', '/placeholders/discount-cards.svg', true),
  ('Gift Cards', 'gift-cards', 'App Store, Google Play and console store gift cards.', '/placeholders/gift-cards.svg', true),
  ('Software', 'software', 'Productivity, security and utility software licences.', '/placeholders/software.svg', true)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = COALESCE(public.categories.image_url, EXCLUDED.image_url),
  updated_at = now();

-- 2. Products ---------------------------------------------------------------
INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cpu'),
  'Intel Core i9-14900K',
  'intel-core-i9-14900k',
  '24 cores, 32 threads, up to 6.0 GHz for uncompromised desktop performance.',
  'The Core i9-14900K pairs 8 performance cores with 16 efficient cores for 32 threads of throughput, boosting to 6.0 GHz on the best two cores. Unlocked for overclocking on LGA 1700 with support for both DDR4 and DDR5 memory. Ships without a cooler — pair it with a 360 mm AIO or a high-end air tower.',
  2299, 'SAR', 'physical',
  18, 'Intel', 'CPU-INTEL-14900K',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cpu'),
  'Intel Core i5-14600KF',
  'intel-core-i5-14600kf',
  '14 cores and 20 threads — the sensible sweet spot for a gaming build.',
  'Six performance cores and eight efficient cores give the i5-14600KF the multi-threaded headroom of last generation''s flagships at a mid-range price. The KF suffix means no integrated graphics, so plan on a discrete GPU. Unlocked multiplier, LGA 1700.',
  1149, 'SAR', 'physical',
  34, 'Intel', 'CPU-INTEL-14600KF',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cpu'),
  'AMD Ryzen 9 7950X',
  'amd-ryzen-9-7950x',
  '16 Zen 4 cores at up to 5.7 GHz for rendering and compilation workloads.',
  'Sixteen Zen 4 cores and 32 threads on the AM5 platform, with 80 MB of combined cache and a 5.7 GHz boost. Built for content creation, simulation and large compiles, with integrated RDNA 2 graphics for display-out without a GPU.',
  2499, 'SAR', 'physical',
  12, 'AMD', 'CPU-AMD-7950X',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cpu'),
  'AMD Ryzen 7 7800X3D',
  'amd-ryzen-7-7800x3d',
  '3D V-Cache gaming specialist — 96 MB of L3 where it matters most.',
  'Eight Zen 4 cores stacked with AMD 3D V-Cache for 96 MB of L3, which is exactly what high-frame-rate gaming likes. Runs cooler and quieter than its core count suggests thanks to a conservative 120 W package power. AM5 socket, DDR5 only.',
  1899, 'SAR', 'physical',
  0, 'AMD', 'CPU-AMD-7800X3D',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cpu'),
  'AMD Ryzen 5 7600',
  'amd-ryzen-5-7600',
  'Six Zen 4 cores with a bundled cooler — the value entry to AM5.',
  'A six-core, twelve-thread Zen 4 processor that boosts to 5.1 GHz and includes the Wraith Stealth cooler in the box. Integrated graphics let you build and troubleshoot before the GPU arrives. AM5 socket with a long upgrade runway.',
  899, 'SAR', 'physical',
  41, 'AMD', 'CPU-AMD-7600',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gpu'),
  'NVIDIA GeForce RTX 4090 Founders Edition',
  'nvidia-geforce-rtx-4090-founders-edition',
  '24 GB GDDR6X. The reference point for 4K and heavy CUDA work.',
  'Ada Lovelace at full stretch: 16,384 CUDA cores, 24 GB of GDDR6X and a triple-slot vapour chamber cooler in NVIDIA''s own shroud. Handles 4K path tracing, large-format video editing and local model inference. Requires a 850 W or better power supply and four PCIe 8-pin connectors via the included adapter.',
  8999, 'SAR', 'physical',
  4, 'NVIDIA', 'GPU-NV-4090FE',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gpu'),
  'ASUS TUF Gaming RTX 4070 Ti SUPER 16GB',
  'asus-tuf-gaming-rtx-4070-ti-super-16gb',
  '16 GB of VRAM and a heavy triple-fan cooler for quiet 1440p and 4K.',
  'The SUPER refresh widens the memory bus to 256-bit and lifts VRAM to 16 GB, which keeps texture-heavy titles and creative applications comfortable. TUF Gaming cooling means large axial fans, a full-length vapour chamber and a dual-BIOS switch for a quieter profile.',
  4299, 'SAR', 'physical',
  9, 'ASUS', 'GPU-ASUS-4070TIS',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gpu'),
  'MSI Gaming X RTX 4060 Ti 16GB',
  'msi-gaming-x-rtx-4060-ti-16gb',
  'Doubled VRAM for 1440p gaming and local AI experimentation.',
  'The 16 GB variant of the 4060 Ti trades raw bandwidth for capacity, which suits texture-heavy games at 1440p and small local models. MSI''s TORX 5.0 fans stop entirely under light load, so the card is silent on the desktop.',
  2199, 'SAR', 'physical',
  22, 'MSI', 'GPU-MSI-4060TI16',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gpu'),
  'Sapphire Pulse Radeon RX 7800 XT',
  'sapphire-pulse-radeon-rx-7800-xt',
  '16 GB RDNA 3 — strong raster performance per riyal at 1440p.',
  'RDNA 3 with 60 compute units and 16 GB of GDDR6 on a 256-bit bus. The Pulse cooler is understated and quiet, with a dual-BIOS switch. A strong choice for high-refresh 1440p where raw rasterisation matters more than ray tracing.',
  2499, 'SAR', 'physical',
  15, 'Sapphire', 'GPU-SAPP-7800XT',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gpu'),
  'PowerColor Hellhound Radeon RX 7600',
  'powercolor-hellhound-radeon-rx-7600',
  'Compact 8 GB card for 1080p high-refresh gaming.',
  'A dual-fan, two-slot RDNA 3 card sized for smaller builds. Eight gigabytes of GDDR6 and a 165 W board power make it easy on a mid-range PSU, and the Hellhound cooler keeps noise low under sustained load.',
  1199, 'SAR', 'physical',
  27, 'PowerColor', 'GPU-PC-7600',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'ram'),
  'Corsair Vengeance DDR5 32GB (2×16) 6000 CL30',
  'corsair-vengeance-ddr5-32gb-2-16-6000-cl30',
  'The default DDR5 kit for AM5 and LGA 1700 builds.',
  'A 6000 MT/s kit at CAS 30 with on-die ECC and an aluminium heat spreader low enough to clear tall air coolers. EXPO and XMP profiles are both on the SPD, so a single BIOS toggle gets you rated speed on either platform.',
  649, 'SAR', 'physical',
  48, 'Corsair', 'RAM-COR-DDR5-32',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'ram'),
  'G.Skill Trident Z5 RGB DDR5 64GB (2×32) 6400',
  'g-skill-trident-z5-rgb-ddr5-64gb-2-32-6400',
  '64 GB at 6400 MT/s for virtual machines and large timelines.',
  'Two 32 GB modules binned for 6400 MT/s, with the Trident Z5 RGB light bar and a brushed aluminium spreader. The capacity headroom suits video editing, VM labs and memory-hungry simulation work.',
  1499, 'SAR', 'physical',
  16, 'G.Skill', 'RAM-GSK-DDR5-64',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'ram'),
  'Kingston Fury Beast DDR5 32GB (2×16) 5600',
  'kingston-fury-beast-ddr5-32gb-2-16-5600',
  'Low-profile 5600 MT/s memory that clears every cooler.',
  'A no-nonsense 32 GB DDR5 kit with a compact heat spreader designed to sit under wide air coolers. Plug-and-play at 5600 MT/s with automatic overclocking on supported boards.',
  549, 'SAR', 'physical',
  52, 'Kingston', 'RAM-KING-DDR5-32',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'ram'),
  'Corsair Vengeance LPX DDR4 32GB (2×16) 3600',
  'corsair-vengeance-lpx-ddr4-32gb-2-16-3600',
  'Proven DDR4 for AM4 and LGA 1200 upgrades.',
  'The low-profile DDR4 kit that has been the default recommendation for years: 3600 MT/s, CAS 18, and a heat spreader short enough for any cooler. Ideal for refreshing an older platform rather than replacing it.',
  419, 'SAR', 'physical',
  38, 'Corsair', 'RAM-COR-DDR4-32',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'ram'),
  'Crucial Pro DDR5 16GB (2×8) 5600',
  'crucial-pro-ddr5-16gb-2-8-5600',
  'Entry DDR5 from Micron''s own brand.',
  'Micron silicon under the Crucial label, running at 5600 MT/s with on-die ECC. A sensible starting point for an office or light gaming build with a clear path to adding a second kit later.',
  249, 'SAR', 'physical',
  60, 'Crucial', 'RAM-CRU-DDR5-16',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'motherboards'),
  'ASUS ROG Strix Z790-E Gaming WiFi II',
  'asus-rog-strix-z790-e-gaming-wifi-ii',
  'Flagship LGA 1700 board with Wi-Fi 7 and five M.2 slots.',
  'A 20+1 power stage design, five M.2 sockets (one PCIe 5.0), Wi-Fi 7, 5 Gb Ethernet and USB4 on the rear. The Q-Release and Q-Latch tool-less mechanisms make GPU and SSD changes genuinely quick.',
  2199, 'SAR', 'physical',
  11, 'ASUS', 'MB-ASUS-Z790E',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'motherboards'),
  'MSI MAG B650 Tomahawk WiFi',
  'msi-mag-b650-tomahawk-wifi',
  'The value AM5 workhorse: strong VRM, Wi-Fi 6E, four M.2.',
  'A 14+2+1 power delivery with 8 mm heat pipes handles a Ryzen 9 without throttling. Four M.2 sockets, 2.5 Gb Ethernet, Wi-Fi 6E and a clear-CMOS button on the rear panel. ATX, DDR5, AM5.',
  999, 'SAR', 'physical',
  24, 'MSI', 'MB-MSI-B650TOM',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'motherboards'),
  'Gigabyte X670E AORUS Master',
  'gigabyte-x670e-aorus-master',
  'PCIe 5.0 everywhere for a no-compromise AM5 build.',
  'X670E gives PCIe 5.0 to both the primary graphics slot and the first two M.2 sockets. A 16+2+2 phase VRM with a fin-array heatsink, Wi-Fi 6E, 10 Gb-ready networking and a generous rear USB layout.',
  2499, 'SAR', 'physical',
  6, 'Gigabyte', 'MB-GB-X670EM',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'motherboards'),
  'ASRock B760M Pro RS',
  'asrock-b760m-pro-rs',
  'Compact mATX board for a tidy, affordable Intel build.',
  'Micro-ATX with DDR5 support, three M.2 sockets and a 8+1+1 power stage design that is comfortable with an i5. A practical foundation for a small-form-factor office or gaming machine.',
  549, 'SAR', 'physical',
  33, 'ASRock', 'MB-ASROCK-B760M',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'motherboards'),
  'ASUS TUF Gaming B650-Plus WiFi',
  'asus-tuf-gaming-b650-plus-wifi',
  'Durable AM5 mid-range with Wi-Fi 6 and two PCIe 5.0 M.2 slots.',
  'TUF components, a 12+2 power stage array and generous heatsinks. Two of the three M.2 sockets are PCIe 5.0, and BIOS FlashBack means you can update firmware without a CPU installed.',
  849, 'SAR', 'physical',
  29, 'ASUS', 'MB-ASUS-B650P',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'storage'),
  'Samsung 990 PRO 2TB NVMe SSD',
  'samsung-990-pro-2tb-nvme-ssd',
  'Up to 7,450 MB/s sequential reads with excellent sustained write behaviour.',
  'Samsung''s Pascal controller and V-NAND deliver 7,450 MB/s reads and 6,900 MB/s writes with 1,200 TBW of endurance. The nickel-coated controller keeps thermals sane in a laptop or console, and it is fully compatible with PS5.',
  799, 'SAR', 'physical',
  44, 'Samsung', 'SSD-SAM-990P-2T',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'storage'),
  'WD Black SN850X 1TB NVMe SSD',
  'wd-black-sn850x-1tb-nvme-ssd',
  'Gen 4 speed with a game-focused caching mode.',
  'Sequential reads to 7,300 MB/s and strong random performance make this a natural boot drive. The optional Game Mode 2 predictive caching helps with large open-world streaming. Heatsink-free version — check your board has M.2 cooling.',
  449, 'SAR', 'physical',
  51, 'Western Digital', 'SSD-WD-SN850X-1T',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'storage'),
  'Crucial T700 2TB PCIe 5.0 SSD',
  'crucial-t700-2tb-pcie-5-0-ssd',
  'PCIe 5.0 at up to 12,400 MB/s for the fastest workstation transfers.',
  'A Phison E26 controller paired with 232-layer Micron NAND reaches 12,400 MB/s reads. Genuinely useful for large media ingest and dataset loading; requires an actively cooled PCIe 5.0 M.2 slot.',
  1299, 'SAR', 'physical',
  13, 'Crucial', 'SSD-CRU-T700-2T',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'storage'),
  'Seagate IronWolf 8TB NAS HDD',
  'seagate-ironwolf-8tb-nas-hdd',
  'CMR drive rated for 24/7 multi-bay NAS duty.',
  'Conventional magnetic recording at 7,200 rpm with a 256 MB cache and a 180 TB/year workload rating. Rotational vibration sensors keep it stable in multi-drive enclosures, and it carries a three-year warranty.',
  999, 'SAR', 'physical',
  19, 'Seagate', 'HDD-SEA-IW-8T',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'storage'),
  'Samsung 870 EVO 1TB SATA SSD',
  'samsung-870-evo-1tb-sata-ssd',
  'The dependable 2.5-inch SATA upgrade for older machines.',
  'Six hundred megabytes per second over SATA, which is the interface limit rather than the drive''s. The obvious way to modernise a laptop or a system without an M.2 slot, with 600 TBW of endurance behind it.',
  349, 'SAR', 'physical',
  0, 'Samsung', 'SSD-SAM-870E-1T',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'power-supplies'),
  'Corsair RM1000x SHIFT 1000W 80+ Gold',
  'corsair-rm1000x-shift-1000w-80-gold',
  'Side-mounted connectors that stay reachable after the build is closed.',
  'A fully modular 1000 W Gold unit whose connector panel faces the side panel, so cables can be changed without pulling the PSU. Includes a native 12V-2x6 cable for current GPUs and a 135 mm fluid-dynamic-bearing fan that stays off under light load.',
  899, 'SAR', 'physical',
  21, 'Corsair', 'PSU-COR-RM1000X',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'power-supplies'),
  'Seasonic Vertex GX-850 850W Gold',
  'seasonic-vertex-gx-850-850w-gold',
  'ATX 3.0 with a native 12V-2x6 cable and excellent transient handling.',
  'Seasonic''s Vertex platform is built for the power spikes modern GPUs produce, holding regulation through 200% transient excursions. Fully modular, Gold efficiency, twelve-year warranty.',
  749, 'SAR', 'physical',
  26, 'Seasonic', 'PSU-SEA-GX850',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'power-supplies'),
  'be quiet! Pure Power 12 M 750W',
  'be-quiet-pure-power-12-m-750w',
  'Quiet ATX 3.0 unit for a mainstream build.',
  'A 120 mm rifle-bearing fan and a conservative fan curve keep this unit almost inaudible in normal use. ATX 3.0 compliant with a 12V-2x6 connector, fully modular cabling and Gold efficiency.',
  499, 'SAR', 'physical',
  30, 'be quiet!', 'PSU-BQ-PP12M750',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'power-supplies'),
  'MSI MAG A650BN 650W Bronze',
  'msi-mag-a650bn-650w-bronze',
  'Straightforward non-modular power for an entry build.',
  'Six hundred and fifty watts at 80 PLUS Bronze with flat black cables. Non-modular, which keeps the price down; sized for a build with a mid-range GPU and a single SSD.',
  259, 'SAR', 'physical',
  37, 'MSI', 'PSU-MSI-A650BN',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'power-supplies'),
  'ASUS ROG Thor 1200W Platinum II',
  'asus-rog-thor-1200w-platinum-ii',
  'Platinum efficiency with an OLED wattage readout.',
  'A 1200 W Platinum unit co-engineered with Seasonic, wrapped in an aluminium shroud with an OLED power meter and addressable lighting. The 135 mm Axial-tech fan stays idle below 60% load.',
  1799, 'SAR', 'physical',
  7, 'ASUS', 'PSU-ASUS-THOR1200',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cases'),
  'Lian Li O11 Dynamic EVO XL',
  'lian-li-o11-dynamic-evo-xl',
  'Dual-chamber showcase chassis with room for three 360 mm radiators.',
  'Tempered glass on two sides, a reversible motherboard tray and mounting for up to three 360 mm radiators. E-ATX capable with a separate chamber for the PSU and cables. Fans are not included — plan for at least six.',
  1099, 'SAR', 'physical',
  14, 'Lian Li', 'CASE-LL-O11XL',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cases'),
  'Fractal Design North',
  'fractal-design-north',
  'Walnut front, mesh sides — a case that belongs on a desk.',
  'Real walnut slats over a mesh intake, with two 140 mm Aspect fans included. Supports a 360 mm radiator in the front and 280 mm up top, and the tempered glass variant keeps the wood front as the visual anchor.',
  699, 'SAR', 'physical',
  23, 'Fractal Design', 'CASE-FD-NORTH',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cases'),
  'NZXT H7 Flow',
  'nzxt-h7-flow',
  'Perforated front and top for straightforward high-airflow cooling.',
  'A clean mid tower with a cable bar, a removable radiator bracket and generous perforation front and top. Ships with two 120 mm fans and takes a 360 mm radiator in the front.',
  649, 'SAR', 'physical',
  25, 'NZXT', 'CASE-NZXT-H7F',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cases'),
  'Corsair 4000D Airflow',
  'corsair-4000d-airflow',
  'The default airflow mid tower — quiet, roomy, easy to build in.',
  'A high-density front intake, a RapidRoute cable channel and two included 120 mm fans. It fits 360 mm radiators in the front, 280 mm up top, and long GPUs without drama.',
  429, 'SAR', 'physical',
  40, 'Corsair', 'CASE-COR-4000D',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cases'),
  'Cooler Master MasterBox TD500 Mesh V2',
  'cooler-master-masterbox-td500-mesh-v2',
  'Three ARGB fans included and a distinctive polygonal mesh front.',
  'The crystalline mesh front panel filters intake without choking it, and three 120 mm ARGB fans come pre-installed. Supports 360 mm radiators and vertical GPU mounting with an optional bracket.',
  379, 'SAR', 'physical',
  31, 'Cooler Master', 'CASE-CM-TD500V2',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cooling'),
  'Noctua NH-D15 chromax.black',
  'noctua-nh-d15-chromax-black',
  'The benchmark dual-tower air cooler, in black.',
  'Two 140 mm NF-A15 fans on a six-heatpipe dual tower, matching many 280 mm liquid coolers while staying quieter. The chromax.black finish drops the traditional beige. Check clearance against tall memory before ordering.',
  449, 'SAR', 'physical',
  28, 'Noctua', 'COOL-NOC-D15C',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cooling'),
  'ARCTIC Liquid Freezer III 360',
  'arctic-liquid-freezer-iii-360',
  'A 360 mm AIO with a VRM fan and thick radiator.',
  'The 38 mm-thick radiator and P12 PWM PST fans give this cooler an unusual performance-per-riyal advantage, and the integrated VRM fan cools the area around the socket. Six-year warranty.',
  599, 'SAR', 'physical',
  20, 'ARCTIC', 'COOL-ARC-LF3-360',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cooling'),
  'Corsair iCUE H150i ELITE LCD XT',
  'corsair-icue-h150i-elite-lcd-xt',
  '360 mm AIO with a customisable IPS display on the pump head.',
  'A 480×480 IPS panel on the pump block can show temperatures, GIFs or system stats. Three AF120 RGB ELITE fans and a cold plate designed for the larger AM5 and LGA 1700 dies.',
  1099, 'SAR', 'physical',
  10, 'Corsair', 'COOL-COR-H150IXT',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cooling'),
  'be quiet! Dark Rock Pro 5',
  'be-quiet-dark-rock-pro-5',
  'Near-silent dual tower with a removable front fan for RAM clearance.',
  'Seven heat pipes and a Silent Wings fan pairing keep this under 24 dB(A) at full tilt. The front fan can be repositioned to clear tall memory, and the brushed aluminium cap keeps it understated.',
  419, 'SAR', 'physical',
  17, 'be quiet!', 'COOL-BQ-DRP5',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'cooling'),
  'Thermalright Peerless Assassin 120 SE',
  'thermalright-peerless-assassin-120-se',
  'Dual-tower performance at a budget price.',
  'Six heat pipes, two 120 mm fans and a mirror-finish base for well under half the price of the usual dual towers. The value benchmark for anyone cooling a mid-range CPU.',
  179, 'SAR', 'physical',
  46, 'Thermalright', 'COOL-TR-PA120SE',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'keys'),
  'Windows 11 Pro — OEM Activation Key',
  'windows-11-pro-oem-activation-key',
  'Full Windows 11 Pro licence delivered as a digital activation key.',
  'A single-device OEM licence for Windows 11 Pro, including BitLocker, Remote Desktop host, Hyper-V and domain join. The key is revealed on your order page once payment is confirmed, together with activation instructions.',
  349, 'SAR', 'digital',
  8, 'Microsoft', 'KEY-WIN11-PRO',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'keys'),
  'Windows 11 Home — OEM Activation Key',
  'windows-11-home-oem-activation-key',
  'Windows 11 Home licence for a single device.',
  'The standard Windows 11 edition for personal machines. Delivered as a digital activation key with step-by-step instructions on your order page.',
  249, 'SAR', 'digital',
  8, 'Microsoft', 'KEY-WIN11-HOME',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'keys'),
  'Windows Server 2022 Standard — Activation Key',
  'windows-server-2022-standard-activation-key',
  'Server 2022 Standard licence for lab and small-business use.',
  'Standard edition covering two Hyper-V virtual instances, Storage Spaces Direct client access and the full server management stack. Delivered digitally.',
  1899, 'SAR', 'digital',
  5, 'Microsoft', 'KEY-WINSRV-2022',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'keys'),
  'Cyberpunk 2077: Ultimate Edition — PC Game Key',
  'cyberpunk-2077-ultimate-edition-pc-game-key',
  'Base game plus the Phantom Liberty expansion, as a PC key.',
  'The complete Cyberpunk 2077 package including Phantom Liberty and every free update. Redeem on PC; the code appears on your order page once payment is confirmed.',
  249, 'SAR', 'digital',
  8, 'CD PROJEKT RED', 'KEY-GAME-CP2077',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'keys'),
  'Elden Ring: Shadow of the Erdtree — PC Key',
  'elden-ring-shadow-of-the-erdtree-pc-key',
  'Expansion key for Elden Ring on PC.',
  'The Shadow of the Erdtree expansion. Requires the base game and a save that has reached the relevant point in the story.',
  199, 'SAR', 'digital',
  8, 'FromSoftware', 'KEY-GAME-ERSOTE',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'keys'),
  'Baldur''s Gate 3 — PC Game Key',
  'baldur-s-gate-3-pc-game-key',
  'The full Baldur''s Gate 3 release as a digital PC key.',
  'Larian''s complete role-playing release, including all post-launch patches. Delivered as a digital key on your order page.',
  229, 'SAR', 'digital',
  8, 'Larian Studios', 'KEY-GAME-BG3',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'keys'),
  'Office LTSC Professional Plus 2021 — Key',
  'office-ltsc-professional-plus-2021-key',
  'Perpetual Office licence — no subscription required.',
  'Word, Excel, PowerPoint, Outlook, Access and Publisher as a one-time purchase for a single device. No recurring fee and no cloud requirement.',
  599, 'SAR', 'digital',
  8, 'Microsoft', 'KEY-OFFICE-LTSC21',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'credit-cards'),
  'techPlus Store Credit — 100 SAR',
  'techplus-store-credit-100-sar',
  'One hundred riyals of store credit, delivered as a code.',
  'Adds 100 SAR of credit to any techPlus account. The code is single-use and never expires. A straightforward way to gift hardware without picking the parts yourself.',
  100, 'SAR', 'digital',
  12, 'techPlus', 'CRED-TP-100',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'credit-cards'),
  'techPlus Store Credit — 250 SAR',
  'techplus-store-credit-250-sar',
  'Two hundred and fifty riyals of store credit.',
  'A mid-tier credit code, sized for a cooler, a memory kit or a power supply. Single-use, no expiry.',
  250, 'SAR', 'digital',
  10, 'techPlus', 'CRED-TP-250',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'credit-cards'),
  'techPlus Store Credit — 500 SAR',
  'techplus-store-credit-500-sar',
  'Five hundred riyals of store credit.',
  'Enough credit for a mainstream GPU contribution or a full storage upgrade. Single-use and transferable until redeemed.',
  500, 'SAR', 'digital',
  8, 'techPlus', 'CRED-TP-500',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'credit-cards'),
  'techPlus Store Credit — 1000 SAR',
  'techplus-store-credit-1000-sar',
  'One thousand riyals of store credit.',
  'The largest single credit code we issue, intended for full-build gifting. Single-use, no expiry.',
  1000, 'SAR', 'digital',
  6, 'techPlus', 'CRED-TP-1000',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'credit-cards'),
  'techPlus Build Fund Credit — 2000 SAR',
  'techplus-build-fund-credit-2000-sar',
  'A two thousand riyal credit code for a complete build.',
  'Issued for full-system purchases. Can be split across multiple orders until the balance is used.',
  2000, 'SAR', 'digital',
  5, 'techPlus', 'CRED-TP-BUILD',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'discount-cards'),
  'techPlus 10% Discount Card',
  'techplus-10-discount-card',
  'Ten percent off a single order, on any category.',
  'A single-use discount code valid across the whole catalogue, including digital goods. Cannot be combined with other discount cards.',
  49, 'SAR', 'digital',
  15, 'techPlus', 'DISC-TP-10',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'discount-cards'),
  'techPlus 15% Discount Card',
  'techplus-15-discount-card',
  'Fifteen percent off a single order.',
  'Single-use, catalogue-wide. The most popular of the discount cards for mid-size builds.',
  89, 'SAR', 'digital',
  12, 'techPlus', 'DISC-TP-15',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'discount-cards'),
  'techPlus 25% Discount Card — Hardware',
  'techplus-25-discount-card-hardware',
  'Twenty-five percent off physical hardware.',
  'Restricted to physical products — CPUs, GPUs, memory, boards, storage, power, cases and cooling. Does not apply to digital goods.',
  149, 'SAR', 'digital',
  10, 'techPlus', 'DISC-TP-25HW',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'discount-cards'),
  'techPlus Free Delivery Card — 5 Uses',
  'techplus-free-delivery-card-5-uses',
  'Waives the 10 SAR delivery fee on five orders.',
  'A multi-use code that removes the flat delivery fee from your next five physical orders. Useful if you build in stages.',
  39, 'SAR', 'digital',
  20, 'techPlus', 'DISC-TP-DELIV',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'discount-cards'),
  'techPlus Student Discount Card',
  'techplus-student-discount-card',
  'Twelve percent off, valid for a full academic year.',
  'A longer-lived discount code for students, valid on up to ten orders across twelve months.',
  59, 'SAR', 'digital',
  14, 'techPlus', 'DISC-TP-STUD',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gift-cards'),
  'Apple App Store & iTunes Gift Card — 100 SAR',
  'apple-app-store-itunes-gift-card-100-sar',
  'One hundred riyals for apps, games, music and iCloud storage.',
  'Redeemable against anything Apple sells digitally: App Store purchases, subscriptions, iCloud+ storage and Apple Music. Delivered as a code on your order page.',
  100, 'SAR', 'digital',
  15, 'Apple', 'GIFT-APPLE-100',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gift-cards'),
  'Apple App Store & iTunes Gift Card — 250 SAR',
  'apple-app-store-itunes-gift-card-250-sar',
  'Two hundred and fifty riyals of Apple store credit.',
  'The larger denomination, suited to a year of iCloud+ or a substantial app and subscription budget.',
  250, 'SAR', 'digital',
  10, 'Apple', 'GIFT-APPLE-250',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gift-cards'),
  'Google Play Gift Card — 100 SAR',
  'google-play-gift-card-100-sar',
  'One hundred riyals for the Google Play store.',
  'Credit for Android apps, games, in-app purchases, books and Play Pass. Delivered digitally as a redemption code.',
  100, 'SAR', 'digital',
  15, 'Google', 'GIFT-GPLAY-100',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gift-cards'),
  'Google Play Gift Card — 200 SAR',
  'google-play-gift-card-200-sar',
  'Two hundred riyals of Google Play credit.',
  'The larger Play denomination for heavier in-app spenders or long subscription runs.',
  200, 'SAR', 'digital',
  10, 'Google', 'GIFT-GPLAY-200',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'gift-cards'),
  'PlayStation Store Gift Card — 150 SAR',
  'playstation-store-gift-card-150-sar',
  'One hundred and fifty riyals for the PlayStation Store.',
  'Wallet top-up for games, add-ons and PlayStation Plus. Region-locked to the account''s store, as all PSN credit is.',
  150, 'SAR', 'digital',
  12, 'Sony', 'GIFT-PSN-150',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'software'),
  'Microsoft Office Home & Business 2021',
  'microsoft-office-home-business-2021',
  'Word, Excel, PowerPoint and Outlook — a one-time purchase.',
  'A perpetual licence for one PC or Mac, with no subscription. Includes Outlook, which the Home & Student edition leaves out. Delivered as a digital key.',
  899, 'SAR', 'digital',
  8, 'Microsoft', 'SOFT-MSOFF-HB21',
  true, true
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'software'),
  'Norton 360 Deluxe — 1 Year, 5 Devices',
  'norton-360-deluxe-1-year-5-devices',
  'Anti-malware, VPN and 50 GB of cloud backup for five devices.',
  'Covers Windows, macOS, Android and iOS for twelve months, with a password manager, dark-web monitoring and secure VPN included.',
  199, 'SAR', 'digital',
  12, 'Norton', 'SOFT-NORTON-360D',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'software'),
  'Malwarebytes Premium — 1 Year, 3 Devices',
  'malwarebytes-premium-1-year-3-devices',
  'Real-time malware, ransomware and exploit protection.',
  'Twelve months of Premium protection for three devices, including browser guard and scheduled scanning. Runs alongside most other security suites.',
  149, 'SAR', 'digital',
  12, 'Malwarebytes', 'SOFT-MWB-PREM',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'software'),
  'Parallels Desktop 19 Standard — 1 Year',
  'parallels-desktop-19-standard-1-year',
  'Run Windows on an Apple silicon or Intel Mac.',
  'A twelve-month licence for Parallels Desktop Standard, with Windows 11 ARM support on Apple silicon, coherence mode and shared clipboard and files.',
  349, 'SAR', 'digital',
  10, 'Parallels', 'SOFT-PARALLELS-19',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = 'software'),
  'Acronis Cyber Protect Home Office Essentials — 1 Year',
  'acronis-cyber-protect-home-office-essentials-1-year',
  'Full-disk imaging and backup for one computer.',
  'Image-based backup with bootable recovery media, incremental scheduling and an active ransomware guard. Delivered as a download link plus a licence code.',
  229, 'SAR', 'digital',
  10, 'Acronis', 'SOFT-ACRONIS-CPH',
  true, false
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();

-- 3. Placeholder images -----------------------------------------------------
-- Local SVG placeholders served by the apps themselves, so nothing depends on a
-- remote host. Replace these rows with real uploads from the admin dashboard.
INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cpu.svg', 'Intel Core i9-14900K', 0, true
FROM public.products p
WHERE p.sku = 'CPU-INTEL-14900K'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cpu.svg', 'Intel Core i5-14600KF', 0, true
FROM public.products p
WHERE p.sku = 'CPU-INTEL-14600KF'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cpu.svg', 'AMD Ryzen 9 7950X', 0, true
FROM public.products p
WHERE p.sku = 'CPU-AMD-7950X'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cpu.svg', 'AMD Ryzen 7 7800X3D', 0, true
FROM public.products p
WHERE p.sku = 'CPU-AMD-7800X3D'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cpu.svg', 'AMD Ryzen 5 7600', 0, true
FROM public.products p
WHERE p.sku = 'CPU-AMD-7600'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gpu.svg', 'NVIDIA GeForce RTX 4090 Founders Edition', 0, true
FROM public.products p
WHERE p.sku = 'GPU-NV-4090FE'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gpu.svg', 'ASUS TUF Gaming RTX 4070 Ti SUPER 16GB', 0, true
FROM public.products p
WHERE p.sku = 'GPU-ASUS-4070TIS'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gpu.svg', 'MSI Gaming X RTX 4060 Ti 16GB', 0, true
FROM public.products p
WHERE p.sku = 'GPU-MSI-4060TI16'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gpu.svg', 'Sapphire Pulse Radeon RX 7800 XT', 0, true
FROM public.products p
WHERE p.sku = 'GPU-SAPP-7800XT'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gpu.svg', 'PowerColor Hellhound Radeon RX 7600', 0, true
FROM public.products p
WHERE p.sku = 'GPU-PC-7600'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/ram.svg', 'Corsair Vengeance DDR5 32GB (2×16) 6000 CL30', 0, true
FROM public.products p
WHERE p.sku = 'RAM-COR-DDR5-32'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/ram.svg', 'G.Skill Trident Z5 RGB DDR5 64GB (2×32) 6400', 0, true
FROM public.products p
WHERE p.sku = 'RAM-GSK-DDR5-64'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/ram.svg', 'Kingston Fury Beast DDR5 32GB (2×16) 5600', 0, true
FROM public.products p
WHERE p.sku = 'RAM-KING-DDR5-32'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/ram.svg', 'Corsair Vengeance LPX DDR4 32GB (2×16) 3600', 0, true
FROM public.products p
WHERE p.sku = 'RAM-COR-DDR4-32'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/ram.svg', 'Crucial Pro DDR5 16GB (2×8) 5600', 0, true
FROM public.products p
WHERE p.sku = 'RAM-CRU-DDR5-16'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/motherboards.svg', 'ASUS ROG Strix Z790-E Gaming WiFi II', 0, true
FROM public.products p
WHERE p.sku = 'MB-ASUS-Z790E'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/motherboards.svg', 'MSI MAG B650 Tomahawk WiFi', 0, true
FROM public.products p
WHERE p.sku = 'MB-MSI-B650TOM'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/motherboards.svg', 'Gigabyte X670E AORUS Master', 0, true
FROM public.products p
WHERE p.sku = 'MB-GB-X670EM'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/motherboards.svg', 'ASRock B760M Pro RS', 0, true
FROM public.products p
WHERE p.sku = 'MB-ASROCK-B760M'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/motherboards.svg', 'ASUS TUF Gaming B650-Plus WiFi', 0, true
FROM public.products p
WHERE p.sku = 'MB-ASUS-B650P'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/storage.svg', 'Samsung 990 PRO 2TB NVMe SSD', 0, true
FROM public.products p
WHERE p.sku = 'SSD-SAM-990P-2T'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/storage.svg', 'WD Black SN850X 1TB NVMe SSD', 0, true
FROM public.products p
WHERE p.sku = 'SSD-WD-SN850X-1T'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/storage.svg', 'Crucial T700 2TB PCIe 5.0 SSD', 0, true
FROM public.products p
WHERE p.sku = 'SSD-CRU-T700-2T'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/storage.svg', 'Seagate IronWolf 8TB NAS HDD', 0, true
FROM public.products p
WHERE p.sku = 'HDD-SEA-IW-8T'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/storage.svg', 'Samsung 870 EVO 1TB SATA SSD', 0, true
FROM public.products p
WHERE p.sku = 'SSD-SAM-870E-1T'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/power-supplies.svg', 'Corsair RM1000x SHIFT 1000W 80+ Gold', 0, true
FROM public.products p
WHERE p.sku = 'PSU-COR-RM1000X'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/power-supplies.svg', 'Seasonic Vertex GX-850 850W Gold', 0, true
FROM public.products p
WHERE p.sku = 'PSU-SEA-GX850'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/power-supplies.svg', 'be quiet! Pure Power 12 M 750W', 0, true
FROM public.products p
WHERE p.sku = 'PSU-BQ-PP12M750'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/power-supplies.svg', 'MSI MAG A650BN 650W Bronze', 0, true
FROM public.products p
WHERE p.sku = 'PSU-MSI-A650BN'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/power-supplies.svg', 'ASUS ROG Thor 1200W Platinum II', 0, true
FROM public.products p
WHERE p.sku = 'PSU-ASUS-THOR1200'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cases.svg', 'Lian Li O11 Dynamic EVO XL', 0, true
FROM public.products p
WHERE p.sku = 'CASE-LL-O11XL'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cases.svg', 'Fractal Design North', 0, true
FROM public.products p
WHERE p.sku = 'CASE-FD-NORTH'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cases.svg', 'NZXT H7 Flow', 0, true
FROM public.products p
WHERE p.sku = 'CASE-NZXT-H7F'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cases.svg', 'Corsair 4000D Airflow', 0, true
FROM public.products p
WHERE p.sku = 'CASE-COR-4000D'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cases.svg', 'Cooler Master MasterBox TD500 Mesh V2', 0, true
FROM public.products p
WHERE p.sku = 'CASE-CM-TD500V2'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cooling.svg', 'Noctua NH-D15 chromax.black', 0, true
FROM public.products p
WHERE p.sku = 'COOL-NOC-D15C'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cooling.svg', 'ARCTIC Liquid Freezer III 360', 0, true
FROM public.products p
WHERE p.sku = 'COOL-ARC-LF3-360'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cooling.svg', 'Corsair iCUE H150i ELITE LCD XT', 0, true
FROM public.products p
WHERE p.sku = 'COOL-COR-H150IXT'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cooling.svg', 'be quiet! Dark Rock Pro 5', 0, true
FROM public.products p
WHERE p.sku = 'COOL-BQ-DRP5'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/cooling.svg', 'Thermalright Peerless Assassin 120 SE', 0, true
FROM public.products p
WHERE p.sku = 'COOL-TR-PA120SE'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/keys.svg', 'Windows 11 Pro — OEM Activation Key', 0, true
FROM public.products p
WHERE p.sku = 'KEY-WIN11-PRO'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/keys.svg', 'Windows 11 Home — OEM Activation Key', 0, true
FROM public.products p
WHERE p.sku = 'KEY-WIN11-HOME'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/keys.svg', 'Windows Server 2022 Standard — Activation Key', 0, true
FROM public.products p
WHERE p.sku = 'KEY-WINSRV-2022'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/keys.svg', 'Cyberpunk 2077: Ultimate Edition — PC Game Key', 0, true
FROM public.products p
WHERE p.sku = 'KEY-GAME-CP2077'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/keys.svg', 'Elden Ring: Shadow of the Erdtree — PC Key', 0, true
FROM public.products p
WHERE p.sku = 'KEY-GAME-ERSOTE'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/keys.svg', 'Baldur''s Gate 3 — PC Game Key', 0, true
FROM public.products p
WHERE p.sku = 'KEY-GAME-BG3'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/keys.svg', 'Office LTSC Professional Plus 2021 — Key', 0, true
FROM public.products p
WHERE p.sku = 'KEY-OFFICE-LTSC21'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/credit-cards.svg', 'techPlus Store Credit — 100 SAR', 0, true
FROM public.products p
WHERE p.sku = 'CRED-TP-100'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/credit-cards.svg', 'techPlus Store Credit — 250 SAR', 0, true
FROM public.products p
WHERE p.sku = 'CRED-TP-250'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/credit-cards.svg', 'techPlus Store Credit — 500 SAR', 0, true
FROM public.products p
WHERE p.sku = 'CRED-TP-500'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/credit-cards.svg', 'techPlus Store Credit — 1000 SAR', 0, true
FROM public.products p
WHERE p.sku = 'CRED-TP-1000'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/credit-cards.svg', 'techPlus Build Fund Credit — 2000 SAR', 0, true
FROM public.products p
WHERE p.sku = 'CRED-TP-BUILD'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/discount-cards.svg', 'techPlus 10% Discount Card', 0, true
FROM public.products p
WHERE p.sku = 'DISC-TP-10'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/discount-cards.svg', 'techPlus 15% Discount Card', 0, true
FROM public.products p
WHERE p.sku = 'DISC-TP-15'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/discount-cards.svg', 'techPlus 25% Discount Card — Hardware', 0, true
FROM public.products p
WHERE p.sku = 'DISC-TP-25HW'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/discount-cards.svg', 'techPlus Free Delivery Card — 5 Uses', 0, true
FROM public.products p
WHERE p.sku = 'DISC-TP-DELIV'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/discount-cards.svg', 'techPlus Student Discount Card', 0, true
FROM public.products p
WHERE p.sku = 'DISC-TP-STUD'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gift-cards.svg', 'Apple App Store & iTunes Gift Card — 100 SAR', 0, true
FROM public.products p
WHERE p.sku = 'GIFT-APPLE-100'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gift-cards.svg', 'Apple App Store & iTunes Gift Card — 250 SAR', 0, true
FROM public.products p
WHERE p.sku = 'GIFT-APPLE-250'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gift-cards.svg', 'Google Play Gift Card — 100 SAR', 0, true
FROM public.products p
WHERE p.sku = 'GIFT-GPLAY-100'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gift-cards.svg', 'Google Play Gift Card — 200 SAR', 0, true
FROM public.products p
WHERE p.sku = 'GIFT-GPLAY-200'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/gift-cards.svg', 'PlayStation Store Gift Card — 150 SAR', 0, true
FROM public.products p
WHERE p.sku = 'GIFT-PSN-150'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/software.svg', 'Microsoft Office Home & Business 2021', 0, true
FROM public.products p
WHERE p.sku = 'SOFT-MSOFF-HB21'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/software.svg', 'Norton 360 Deluxe — 1 Year, 5 Devices', 0, true
FROM public.products p
WHERE p.sku = 'SOFT-NORTON-360D'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/software.svg', 'Malwarebytes Premium — 1 Year, 3 Devices', 0, true
FROM public.products p
WHERE p.sku = 'SOFT-MWB-PREM'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/software.svg', 'Parallels Desktop 19 Standard — 1 Year', 0, true
FROM public.products p
WHERE p.sku = 'SOFT-PARALLELS-19'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, '/placeholders/software.svg', 'Acronis Cyber Protect Home Office Essentials — 1 Year', 0, true
FROM public.products p
WHERE p.sku = 'SOFT-ACRONIS-CPH'
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);

-- 4. Digital product delivery settings ---------------------------------------
INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Open Settings → System → Activation → Change product key, then paste the code exactly as shown. This is a demonstration code and will not activate a real installation.'
FROM public.products p WHERE p.sku = 'KEY-WIN11-PRO'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Settings → System → Activation → Change product key. Demonstration code — not a real licence.'
FROM public.products p WHERE p.sku = 'KEY-WIN11-HOME'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Run "slmgr /ipk <key>" from an elevated prompt. Demonstration code only.'
FROM public.products p WHERE p.sku = 'KEY-WINSRV-2022'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Redeem in your PC game library under “Activate a product”. Demonstration code — it will not unlock a real game.'
FROM public.products p WHERE p.sku = 'KEY-GAME-CP2077'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Redeem in your PC game library. Demonstration code only.'
FROM public.products p WHERE p.sku = 'KEY-GAME-ERSOTE'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Redeem in your PC game library. Demonstration code only.'
FROM public.products p WHERE p.sku = 'KEY-GAME-BG3'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Install the Office deployment package, then enter the key when prompted. Demonstration code only.'
FROM public.products p WHERE p.sku = 'KEY-OFFICE-LTSC21'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'credit', 'Enter the code at checkout to apply the credit to your order. Demonstration code — no real value.'
FROM public.products p WHERE p.sku = 'CRED-TP-100'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'credit', 'Enter the code at checkout. Demonstration code — no real value.'
FROM public.products p WHERE p.sku = 'CRED-TP-250'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'credit', 'Enter the code at checkout. Demonstration code — no real value.'
FROM public.products p WHERE p.sku = 'CRED-TP-500'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'credit', 'Enter the code at checkout. Demonstration code — no real value.'
FROM public.products p WHERE p.sku = 'CRED-TP-1000'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'credit', 'Enter the code at checkout. Demonstration code — no real value.'
FROM public.products p WHERE p.sku = 'CRED-TP-BUILD'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'Apply the code at checkout before choosing a payment method. Demonstration code only.'
FROM public.products p WHERE p.sku = 'DISC-TP-10'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'Apply the code at checkout. Demonstration code only.'
FROM public.products p WHERE p.sku = 'DISC-TP-15'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'Apply the code at checkout on an order containing hardware. Demonstration code only.'
FROM public.products p WHERE p.sku = 'DISC-TP-25HW'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'Apply the code at checkout. Demonstration code only.'
FROM public.products p WHERE p.sku = 'DISC-TP-DELIV'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'Apply the code at checkout. Demonstration code only.'
FROM public.products p WHERE p.sku = 'DISC-TP-STUD'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'Open the App Store, tap your profile, choose “Redeem Gift Card or Code”. Demonstration code — it will not redeem.'
FROM public.products p WHERE p.sku = 'GIFT-APPLE-100'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'App Store → profile → “Redeem Gift Card or Code”. Demonstration code only.'
FROM public.products p WHERE p.sku = 'GIFT-APPLE-250'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'Play Store → profile → Payments and subscriptions → Redeem code. Demonstration code only.'
FROM public.products p WHERE p.sku = 'GIFT-GPLAY-100'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'Play Store → profile → Redeem code. Demonstration code only.'
FROM public.products p WHERE p.sku = 'GIFT-GPLAY-200'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'code', 'PlayStation Store → Redeem Codes. Demonstration code only.'
FROM public.products p WHERE p.sku = 'GIFT-PSN-150'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Sign in at the Microsoft setup page and enter the key. Demonstration code only.'
FROM public.products p WHERE p.sku = 'SOFT-MSOFF-HB21'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Create or sign in to a Norton account and enter the key. Demonstration code only.'
FROM public.products p WHERE p.sku = 'SOFT-NORTON-360D'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Install the client and enter the key under “Activate licence”. Demonstration code only.'
FROM public.products p WHERE p.sku = 'SOFT-MWB-PREM'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'key', 'Open Parallels Desktop and enter the key when prompted. Demonstration code only.'
FROM public.products p WHERE p.sku = 'SOFT-PARALLELS-19'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, 'download', 'Download the installer from the link on your order page and enter the licence code. Demonstration code only.'
FROM public.products p WHERE p.sku = 'SOFT-ACRONIS-CPH'
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();

-- 5. Demo digital codes ------------------------------------------------------
-- Deliberately fake development codes. They are inert and cannot activate
-- anything; replace them with real inventory through the admin dashboard.
INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-WIN11P-0001-TEST'),
    ('DEMO-WIN11P-0002-TEST'),
    ('DEMO-WIN11P-0003-TEST'),
    ('DEMO-WIN11P-0004-TEST'),
    ('DEMO-WIN11P-0005-TEST'),
    ('DEMO-WIN11P-0006-TEST'),
    ('DEMO-WIN11P-0007-TEST'),
    ('DEMO-WIN11P-0008-TEST')
) AS v(code)
WHERE p.sku = 'KEY-WIN11-PRO'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-WIN11H-0001-TEST'),
    ('DEMO-WIN11H-0002-TEST'),
    ('DEMO-WIN11H-0003-TEST'),
    ('DEMO-WIN11H-0004-TEST'),
    ('DEMO-WIN11H-0005-TEST'),
    ('DEMO-WIN11H-0006-TEST'),
    ('DEMO-WIN11H-0007-TEST'),
    ('DEMO-WIN11H-0008-TEST')
) AS v(code)
WHERE p.sku = 'KEY-WIN11-HOME'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-WSRV22-0001-TEST'),
    ('DEMO-WSRV22-0002-TEST'),
    ('DEMO-WSRV22-0003-TEST'),
    ('DEMO-WSRV22-0004-TEST'),
    ('DEMO-WSRV22-0005-TEST')
) AS v(code)
WHERE p.sku = 'KEY-WINSRV-2022'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-CP2077-0001-TEST'),
    ('DEMO-CP2077-0002-TEST'),
    ('DEMO-CP2077-0003-TEST'),
    ('DEMO-CP2077-0004-TEST'),
    ('DEMO-CP2077-0005-TEST'),
    ('DEMO-CP2077-0006-TEST'),
    ('DEMO-CP2077-0007-TEST'),
    ('DEMO-CP2077-0008-TEST')
) AS v(code)
WHERE p.sku = 'KEY-GAME-CP2077'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-ERDTR-0001-TEST'),
    ('DEMO-ERDTR-0002-TEST'),
    ('DEMO-ERDTR-0003-TEST'),
    ('DEMO-ERDTR-0004-TEST'),
    ('DEMO-ERDTR-0005-TEST'),
    ('DEMO-ERDTR-0006-TEST'),
    ('DEMO-ERDTR-0007-TEST'),
    ('DEMO-ERDTR-0008-TEST')
) AS v(code)
WHERE p.sku = 'KEY-GAME-ERSOTE'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-BG3-0001-TEST'),
    ('DEMO-BG3-0002-TEST'),
    ('DEMO-BG3-0003-TEST'),
    ('DEMO-BG3-0004-TEST'),
    ('DEMO-BG3-0005-TEST'),
    ('DEMO-BG3-0006-TEST'),
    ('DEMO-BG3-0007-TEST'),
    ('DEMO-BG3-0008-TEST')
) AS v(code)
WHERE p.sku = 'KEY-GAME-BG3'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-OFF21-0001-TEST'),
    ('DEMO-OFF21-0002-TEST'),
    ('DEMO-OFF21-0003-TEST'),
    ('DEMO-OFF21-0004-TEST'),
    ('DEMO-OFF21-0005-TEST'),
    ('DEMO-OFF21-0006-TEST'),
    ('DEMO-OFF21-0007-TEST'),
    ('DEMO-OFF21-0008-TEST')
) AS v(code)
WHERE p.sku = 'KEY-OFFICE-LTSC21'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-CRED100-0001-TEST'),
    ('DEMO-CRED100-0002-TEST'),
    ('DEMO-CRED100-0003-TEST'),
    ('DEMO-CRED100-0004-TEST'),
    ('DEMO-CRED100-0005-TEST'),
    ('DEMO-CRED100-0006-TEST'),
    ('DEMO-CRED100-0007-TEST'),
    ('DEMO-CRED100-0008-TEST'),
    ('DEMO-CRED100-0009-TEST'),
    ('DEMO-CRED100-0010-TEST'),
    ('DEMO-CRED100-0011-TEST'),
    ('DEMO-CRED100-0012-TEST')
) AS v(code)
WHERE p.sku = 'CRED-TP-100'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-CRED250-0001-TEST'),
    ('DEMO-CRED250-0002-TEST'),
    ('DEMO-CRED250-0003-TEST'),
    ('DEMO-CRED250-0004-TEST'),
    ('DEMO-CRED250-0005-TEST'),
    ('DEMO-CRED250-0006-TEST'),
    ('DEMO-CRED250-0007-TEST'),
    ('DEMO-CRED250-0008-TEST'),
    ('DEMO-CRED250-0009-TEST'),
    ('DEMO-CRED250-0010-TEST')
) AS v(code)
WHERE p.sku = 'CRED-TP-250'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-CRED500-0001-TEST'),
    ('DEMO-CRED500-0002-TEST'),
    ('DEMO-CRED500-0003-TEST'),
    ('DEMO-CRED500-0004-TEST'),
    ('DEMO-CRED500-0005-TEST'),
    ('DEMO-CRED500-0006-TEST'),
    ('DEMO-CRED500-0007-TEST'),
    ('DEMO-CRED500-0008-TEST')
) AS v(code)
WHERE p.sku = 'CRED-TP-500'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-CRED1K-0001-TEST'),
    ('DEMO-CRED1K-0002-TEST'),
    ('DEMO-CRED1K-0003-TEST'),
    ('DEMO-CRED1K-0004-TEST'),
    ('DEMO-CRED1K-0005-TEST'),
    ('DEMO-CRED1K-0006-TEST')
) AS v(code)
WHERE p.sku = 'CRED-TP-1000'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-CREDBLD-0001-TEST'),
    ('DEMO-CREDBLD-0002-TEST'),
    ('DEMO-CREDBLD-0003-TEST'),
    ('DEMO-CREDBLD-0004-TEST'),
    ('DEMO-CREDBLD-0005-TEST')
) AS v(code)
WHERE p.sku = 'CRED-TP-BUILD'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-DISC10-0001-TEST'),
    ('DEMO-DISC10-0002-TEST'),
    ('DEMO-DISC10-0003-TEST'),
    ('DEMO-DISC10-0004-TEST'),
    ('DEMO-DISC10-0005-TEST'),
    ('DEMO-DISC10-0006-TEST'),
    ('DEMO-DISC10-0007-TEST'),
    ('DEMO-DISC10-0008-TEST'),
    ('DEMO-DISC10-0009-TEST'),
    ('DEMO-DISC10-0010-TEST'),
    ('DEMO-DISC10-0011-TEST'),
    ('DEMO-DISC10-0012-TEST'),
    ('DEMO-DISC10-0013-TEST'),
    ('DEMO-DISC10-0014-TEST'),
    ('DEMO-DISC10-0015-TEST')
) AS v(code)
WHERE p.sku = 'DISC-TP-10'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-DISC15-0001-TEST'),
    ('DEMO-DISC15-0002-TEST'),
    ('DEMO-DISC15-0003-TEST'),
    ('DEMO-DISC15-0004-TEST'),
    ('DEMO-DISC15-0005-TEST'),
    ('DEMO-DISC15-0006-TEST'),
    ('DEMO-DISC15-0007-TEST'),
    ('DEMO-DISC15-0008-TEST'),
    ('DEMO-DISC15-0009-TEST'),
    ('DEMO-DISC15-0010-TEST'),
    ('DEMO-DISC15-0011-TEST'),
    ('DEMO-DISC15-0012-TEST')
) AS v(code)
WHERE p.sku = 'DISC-TP-15'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-DISC25-0001-TEST'),
    ('DEMO-DISC25-0002-TEST'),
    ('DEMO-DISC25-0003-TEST'),
    ('DEMO-DISC25-0004-TEST'),
    ('DEMO-DISC25-0005-TEST'),
    ('DEMO-DISC25-0006-TEST'),
    ('DEMO-DISC25-0007-TEST'),
    ('DEMO-DISC25-0008-TEST'),
    ('DEMO-DISC25-0009-TEST'),
    ('DEMO-DISC25-0010-TEST')
) AS v(code)
WHERE p.sku = 'DISC-TP-25HW'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-DISCDEL-0001-TEST'),
    ('DEMO-DISCDEL-0002-TEST'),
    ('DEMO-DISCDEL-0003-TEST'),
    ('DEMO-DISCDEL-0004-TEST'),
    ('DEMO-DISCDEL-0005-TEST'),
    ('DEMO-DISCDEL-0006-TEST'),
    ('DEMO-DISCDEL-0007-TEST'),
    ('DEMO-DISCDEL-0008-TEST'),
    ('DEMO-DISCDEL-0009-TEST'),
    ('DEMO-DISCDEL-0010-TEST'),
    ('DEMO-DISCDEL-0011-TEST'),
    ('DEMO-DISCDEL-0012-TEST'),
    ('DEMO-DISCDEL-0013-TEST'),
    ('DEMO-DISCDEL-0014-TEST'),
    ('DEMO-DISCDEL-0015-TEST'),
    ('DEMO-DISCDEL-0016-TEST'),
    ('DEMO-DISCDEL-0017-TEST'),
    ('DEMO-DISCDEL-0018-TEST'),
    ('DEMO-DISCDEL-0019-TEST'),
    ('DEMO-DISCDEL-0020-TEST')
) AS v(code)
WHERE p.sku = 'DISC-TP-DELIV'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-DISCSTU-0001-TEST'),
    ('DEMO-DISCSTU-0002-TEST'),
    ('DEMO-DISCSTU-0003-TEST'),
    ('DEMO-DISCSTU-0004-TEST'),
    ('DEMO-DISCSTU-0005-TEST'),
    ('DEMO-DISCSTU-0006-TEST'),
    ('DEMO-DISCSTU-0007-TEST'),
    ('DEMO-DISCSTU-0008-TEST'),
    ('DEMO-DISCSTU-0009-TEST'),
    ('DEMO-DISCSTU-0010-TEST'),
    ('DEMO-DISCSTU-0011-TEST'),
    ('DEMO-DISCSTU-0012-TEST'),
    ('DEMO-DISCSTU-0013-TEST'),
    ('DEMO-DISCSTU-0014-TEST')
) AS v(code)
WHERE p.sku = 'DISC-TP-STUD'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-APPL100-0001-TEST'),
    ('DEMO-APPL100-0002-TEST'),
    ('DEMO-APPL100-0003-TEST'),
    ('DEMO-APPL100-0004-TEST'),
    ('DEMO-APPL100-0005-TEST'),
    ('DEMO-APPL100-0006-TEST'),
    ('DEMO-APPL100-0007-TEST'),
    ('DEMO-APPL100-0008-TEST'),
    ('DEMO-APPL100-0009-TEST'),
    ('DEMO-APPL100-0010-TEST'),
    ('DEMO-APPL100-0011-TEST'),
    ('DEMO-APPL100-0012-TEST'),
    ('DEMO-APPL100-0013-TEST'),
    ('DEMO-APPL100-0014-TEST'),
    ('DEMO-APPL100-0015-TEST')
) AS v(code)
WHERE p.sku = 'GIFT-APPLE-100'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-APPL250-0001-TEST'),
    ('DEMO-APPL250-0002-TEST'),
    ('DEMO-APPL250-0003-TEST'),
    ('DEMO-APPL250-0004-TEST'),
    ('DEMO-APPL250-0005-TEST'),
    ('DEMO-APPL250-0006-TEST'),
    ('DEMO-APPL250-0007-TEST'),
    ('DEMO-APPL250-0008-TEST'),
    ('DEMO-APPL250-0009-TEST'),
    ('DEMO-APPL250-0010-TEST')
) AS v(code)
WHERE p.sku = 'GIFT-APPLE-250'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-GPLY100-0001-TEST'),
    ('DEMO-GPLY100-0002-TEST'),
    ('DEMO-GPLY100-0003-TEST'),
    ('DEMO-GPLY100-0004-TEST'),
    ('DEMO-GPLY100-0005-TEST'),
    ('DEMO-GPLY100-0006-TEST'),
    ('DEMO-GPLY100-0007-TEST'),
    ('DEMO-GPLY100-0008-TEST'),
    ('DEMO-GPLY100-0009-TEST'),
    ('DEMO-GPLY100-0010-TEST'),
    ('DEMO-GPLY100-0011-TEST'),
    ('DEMO-GPLY100-0012-TEST'),
    ('DEMO-GPLY100-0013-TEST'),
    ('DEMO-GPLY100-0014-TEST'),
    ('DEMO-GPLY100-0015-TEST')
) AS v(code)
WHERE p.sku = 'GIFT-GPLAY-100'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-GPLY200-0001-TEST'),
    ('DEMO-GPLY200-0002-TEST'),
    ('DEMO-GPLY200-0003-TEST'),
    ('DEMO-GPLY200-0004-TEST'),
    ('DEMO-GPLY200-0005-TEST'),
    ('DEMO-GPLY200-0006-TEST'),
    ('DEMO-GPLY200-0007-TEST'),
    ('DEMO-GPLY200-0008-TEST'),
    ('DEMO-GPLY200-0009-TEST'),
    ('DEMO-GPLY200-0010-TEST')
) AS v(code)
WHERE p.sku = 'GIFT-GPLAY-200'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-PSN150-0001-TEST'),
    ('DEMO-PSN150-0002-TEST'),
    ('DEMO-PSN150-0003-TEST'),
    ('DEMO-PSN150-0004-TEST'),
    ('DEMO-PSN150-0005-TEST'),
    ('DEMO-PSN150-0006-TEST'),
    ('DEMO-PSN150-0007-TEST'),
    ('DEMO-PSN150-0008-TEST'),
    ('DEMO-PSN150-0009-TEST'),
    ('DEMO-PSN150-0010-TEST'),
    ('DEMO-PSN150-0011-TEST'),
    ('DEMO-PSN150-0012-TEST')
) AS v(code)
WHERE p.sku = 'GIFT-PSN-150'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-OFFHB21-0001-TEST'),
    ('DEMO-OFFHB21-0002-TEST'),
    ('DEMO-OFFHB21-0003-TEST'),
    ('DEMO-OFFHB21-0004-TEST'),
    ('DEMO-OFFHB21-0005-TEST'),
    ('DEMO-OFFHB21-0006-TEST'),
    ('DEMO-OFFHB21-0007-TEST'),
    ('DEMO-OFFHB21-0008-TEST')
) AS v(code)
WHERE p.sku = 'SOFT-MSOFF-HB21'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-NRT360-0001-TEST'),
    ('DEMO-NRT360-0002-TEST'),
    ('DEMO-NRT360-0003-TEST'),
    ('DEMO-NRT360-0004-TEST'),
    ('DEMO-NRT360-0005-TEST'),
    ('DEMO-NRT360-0006-TEST'),
    ('DEMO-NRT360-0007-TEST'),
    ('DEMO-NRT360-0008-TEST'),
    ('DEMO-NRT360-0009-TEST'),
    ('DEMO-NRT360-0010-TEST'),
    ('DEMO-NRT360-0011-TEST'),
    ('DEMO-NRT360-0012-TEST')
) AS v(code)
WHERE p.sku = 'SOFT-NORTON-360D'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-MWBPRM-0001-TEST'),
    ('DEMO-MWBPRM-0002-TEST'),
    ('DEMO-MWBPRM-0003-TEST'),
    ('DEMO-MWBPRM-0004-TEST'),
    ('DEMO-MWBPRM-0005-TEST'),
    ('DEMO-MWBPRM-0006-TEST'),
    ('DEMO-MWBPRM-0007-TEST'),
    ('DEMO-MWBPRM-0008-TEST'),
    ('DEMO-MWBPRM-0009-TEST'),
    ('DEMO-MWBPRM-0010-TEST'),
    ('DEMO-MWBPRM-0011-TEST'),
    ('DEMO-MWBPRM-0012-TEST')
) AS v(code)
WHERE p.sku = 'SOFT-MWB-PREM'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-PRLS19-0001-TEST'),
    ('DEMO-PRLS19-0002-TEST'),
    ('DEMO-PRLS19-0003-TEST'),
    ('DEMO-PRLS19-0004-TEST'),
    ('DEMO-PRLS19-0005-TEST'),
    ('DEMO-PRLS19-0006-TEST'),
    ('DEMO-PRLS19-0007-TEST'),
    ('DEMO-PRLS19-0008-TEST'),
    ('DEMO-PRLS19-0009-TEST'),
    ('DEMO-PRLS19-0010-TEST')
) AS v(code)
WHERE p.sku = 'SOFT-PARALLELS-19'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
    ('DEMO-ACRCPH-0001-TEST'),
    ('DEMO-ACRCPH-0002-TEST'),
    ('DEMO-ACRCPH-0003-TEST'),
    ('DEMO-ACRCPH-0004-TEST'),
    ('DEMO-ACRCPH-0005-TEST'),
    ('DEMO-ACRCPH-0006-TEST'),
    ('DEMO-ACRCPH-0007-TEST'),
    ('DEMO-ACRCPH-0008-TEST'),
    ('DEMO-ACRCPH-0009-TEST'),
    ('DEMO-ACRCPH-0010-TEST')
) AS v(code)
WHERE p.sku = 'SOFT-ACRONIS-CPH'
ON CONFLICT (code) DO NOTHING;

-- 6. Keep digital stock equal to the available code count ---------------------
UPDATE public.products p
SET stock_quantity = (
  SELECT count(*) FROM public.digital_product_keys k
  WHERE k.product_id = p.id AND k.status = 'available'
),
updated_at = now()
WHERE p.product_type = 'digital';

COMMIT;

-- Quick verification ---------------------------------------------------------
-- SELECT c.name, count(p.id) AS products
-- FROM public.categories c LEFT JOIN public.products p ON p.category_id = c.id
-- GROUP BY c.name ORDER BY c.name;
