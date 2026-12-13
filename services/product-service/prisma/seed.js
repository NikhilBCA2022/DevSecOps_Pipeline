require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const products = [
  { sku: 'ELEC-001', name: 'Wireless Mouse', category: 'Electronics', priceCents: 129900, stock: 50, description: 'Ergonomic 2.4GHz wireless mouse.' },
  { sku: 'ELEC-002', name: 'Mechanical Keyboard', category: 'Electronics', priceCents: 349900, stock: 30, description: 'Tactile mechanical keyboard with backlight.' },
  { sku: 'ELEC-003', name: 'USB-C Hub 7-in-1', category: 'Electronics', priceCents: 199900, stock: 40, description: 'HDMI, USB-A, SD card and USB-C power passthrough.' },
  { sku: 'ELEC-004', name: 'Bluetooth Speaker', category: 'Electronics', priceCents: 249900, stock: 3, description: 'Portable speaker. Deliberately low stock for testing.' },
  { sku: 'BOOK-001', name: 'Clean Code', category: 'Books', priceCents: 89900, stock: 25, description: 'A handbook of agile software craftsmanship.' },
  { sku: 'BOOK-002', name: 'The Pragmatic Programmer', category: 'Books', priceCents: 94900, stock: 25, description: 'Your journey to mastery.' },
  { sku: 'HOME-001', name: 'Steel Water Bottle 1L', category: 'Home', priceCents: 69900, stock: 100, description: 'Insulated stainless steel bottle.' },
  { sku: 'HOME-002', name: 'Desk Lamp LED', category: 'Home', priceCents: 119900, stock: 35, description: 'Adjustable brightness and colour temperature.' },
  { sku: 'FASH-001', name: 'Cotton T-Shirt', category: 'Fashion', priceCents: 49900, stock: 120, description: 'Plain 100% cotton tee.' },
  { sku: 'FASH-002', name: 'Canvas Backpack', category: 'Fashion', priceCents: 159900, stock: 45, description: '20L backpack with laptop sleeve.' },
  { sku: 'SPRT-001', name: 'Yoga Mat', category: 'Sports', priceCents: 79900, stock: 60, description: 'Non-slip 6mm mat.' },
  { sku: 'MISC-001', name: 'Out Of Stock Sample', category: 'Misc', priceCents: 9900, stock: 0, description: 'Always out of stock, for inventory tests.' },
];

async function main() {
  for (const p of products) {
    await prisma.product.upsert({ where: { sku: p.sku }, update: {}, create: p });
  }
  console.log(`Seeded ${products.length} products.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
