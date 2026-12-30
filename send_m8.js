const fs = require('fs');

const token = process.env.PANDASCORE_TOKEN;
const webhookUrl = process.env.DISCORD_WEBHOOK_M8;

if (!token) throw new Error('Secret PANDASCORE_TOKEN manquant.');
if (!webhookUrl) throw new Error('Secret DISCORD_WEBHOOK_M8 manquant.');

const CACHE_FILE = 'last_m8.json';

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    }
  });
  if (!res.ok) throw new Error(`Erreur API ${res.status}`);
  return res.json();
}

async function run() {
  // 1. Récupérer les matchs à venir et en cours de Gentle Mates
  const [upcoming, running] = await Promise.all([
    fetchJson('https://api.pandascore.co/matches/upcoming?search[name]=Gentle%20Mates&per_page=10'),
    fetchJson('https://api.pandascore.co/matches/running?search[name]=Gentle%20Mates&per_page=10')
  ]);

  const allMatches = [...running, ...upcoming];

  if (allMatches.length === 0) {
    console.log('Aucun match M8 en cours ou à venir.');
    return;
  }

  // 2. Créer une signature basée uniquement sur l'ID, la date et le statut
  const signature = JSON.stringify(
    allMatches
      .map((m) => `${m.id}-${m.begin_at}-${m.status}`)
      .sort()
  );

  // 3. Comparer avec ce qui a déjà été envoyé
  if (fs.existsSync(CACHE_FILE)) {
    const previousSignature = fs.readFileSync(CACHE_FILE, 'utf8');
    if (previousSignature === signature) {
      console.log('Aucune nouveauté M8, rien envoyé sur Discord.');
      return;
    }
  }

  // 4. Construire le message Discord
  const fields = allMatches.slice(0, 10).map((m) => {
    const dateStr = m.begin_at
      ? new Date(m.begin_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })
      : 'Date à définir';
    const game = m.videogame?.name || 'Esport';
    const status = m.status === 'running' ? '🔴 EN COURS' : '⏳ À venir';
    return {
      name: `${status} • ${m.name || 'Match M8'}`,
      value: `🎮 **${game}**\n🗓️ ${dateStr}`,
      inline: false
    };
  });

  const payload = {
    username: 'Tracker M8 Esport',
    embeds: [
      {
        title: '🦅 Nouveautés / Matchs Gentle Mates (M8)',
        color: 0x000000,
        fields,
        timestamp: new Date().toISOString()
      }
    ]
  };

  // 5. Envoyer sur Discord
  const discordRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!discordRes.ok) {
    throw new Error(`Erreur Discord ${discordRes.status}: ${await discordRes.text()}`);
  }

  // 6. Sauvegarder la nouvelle signature pour la prochaine fois
  fs.writeFileSync(CACHE_FILE, signature, 'utf8');
  console.log('Nouveauté M8 envoyée et enregistrée dans last_m8.json !');
}

run();
