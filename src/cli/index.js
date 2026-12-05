// Dispatcher : chaque fichier de src/cli/commands/ exporte { nom, aide, run(args) }.
const fs = require('fs');
const path = require('path');

async function main(argv) {
  const dir = path.join(__dirname, 'commands');
  const commandes = Object.fromEntries(
    fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => {
      const c = require(path.join(dir, f));
      return [c.nom, c];
    })
  );
  const [nom, ...args] = argv;
  if (!nom || nom === '--help' || !commandes[nom]) {
    if (nom && nom !== '--help') console.error(`Commande inconnue : ${nom}`);
    console.log('Usage : syncprospect <commande> [options]\n');
    for (const c of Object.values(commandes)) console.log(`  ${c.nom.padEnd(12)} ${c.resume}`);
    process.exit(nom && nom !== '--help' ? 1 : 0);
  }
  const cmd = commandes[nom];
  if (args.includes('--help')) return console.log(cmd.aide);
  try {
    await cmd.run(args);
  } catch (e) {
    console.error(`Erreur : ${e.message}`); // ENF05 : message en français
    process.exitCode = e.code === 'SIGINT' ? 130 : 1;
  }
}

module.exports = { main };
