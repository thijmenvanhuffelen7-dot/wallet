// npm run setup — eenmalige voorbereiding na npm install.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const major = Number(process.versions.node.split('.')[0]);
if (major < 20) {
  console.error(`Node ${process.versions.node} is te oud. Installeer Node 20 of nieuwer.`);
  process.exit(1);
}

const env = path.join(root, '.env');
const example = path.join(root, '.env.example');
if (!fs.existsSync(env)) {
  fs.copyFileSync(example, env);
  console.log('✓ .env aangemaakt vanuit .env.example — vul je Privy App ID in.');
} else {
  console.log('✓ .env bestaat al');
}

if (!fs.existsSync(path.join(root, 'node_modules'))) {
  console.log('! Draai eerst npm install');
} else {
  console.log('✓ node_modules aanwezig');
}

console.log('\nKlaar. Start de app met: npx expo start');
console.log('Scan de QR-code met Expo Go (iPhone: Camera-app, Android: Expo Go-app).');
