import { openDatabase } from './db.mjs';

const db = openDatabase(process.env.DATABASE_PATH);
const count = db.prepare('SELECT COUNT(*) as c FROM users').get();
console.log(`Database initialized & seeded successfully. Users count: ${count.c}`);
db.close();
