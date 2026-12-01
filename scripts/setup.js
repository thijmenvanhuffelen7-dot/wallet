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

// Laat zien wat al ingevuld is
const vars = Object.fromEntries(
  fs.readFileSync(env, 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  }),
);
const check = (k, what) => console.log(`${vars[k] ? '✓' : '·'} ${what}${vars[k] ? '' : ' (leeg → demo)'}`);
check('EXPO_PUBLIC_PRIVY_APP_ID', 'Privy App ID');
check('EXPO_PUBLIC_SUPABASE_URL', 'Supabase URL');
check('EXPO_PUBLIC_SUPABASE_ANON_KEY', 'Supabase anon key');
check('EXPO_PUBLIC_JUPITER_FEE_WALLET', 'Fee-wallet voor swaps');

console.log('\nKlaar. Zie SETUP.md voor de volgende stappen.');
console.log('Snel kijken (demo, zonder keys): npx expo start  → open in Expo Go of druk w voor web.');
console.log('Echte wallet: development build nodig → npm run build:dev');
