const webhookUrl = process.env.DISCORD_WEBHOOK_M8;
const token = process.env.PANDASCORE_TOKEN;

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/json'
};

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Erreur API ${res.status}`);
  return res.json();
}

async function run() {
  // 1. Récupère les IDs de l'équipe "Gentle Mates" sur tous les jeux disponibles
  const teams = await fetchJson('https://api.pandascore.co/teams?search[name]=Gentle Mates');
  const teamIds = teams.map(t => t.id).join(',');

  if (!teamIds) {
    console.log('Aucune équipe Gentle Mates trouvée.');
    return;
  }

  // 2. Récupère les matchs en cours et les 5 prochains matchs
  const [running, upcoming] = await Promise.all([
    fetchJson(`https://api.pandascore.co/matches/running?filter[opponent_id]=${teamIds}`),
    fetchJson(`https://api.pandascore.co/matches/upcoming?filter[opponent_id]=${teamIds}&sort=begin_at&per_page=5`)
  ]);

  const fields = [];

  if (running.length > 0) {
    fields.push({
      name: '🔴 MATCHS EN COURS',
      value: running.map(m => `**${m.videogame.name}** : ${m.name} (${m.league.name})`).join('\n')
    });
  }

  if (upcoming.length > 0) {
    fields.push({
      name: '📅 PROCHAINS MATCHS',
      value: upcoming.map(m => {
        const date = new Date(m.begin_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
        return `**${m.videogame.name}** — ${m.name}\n> ${date} (${m.league.name})`;
      }).join('\n')
    });
  }

  if (fields.length === 0) {
    console.log('Aucun match en cours ou à venir pour M8.');
    return; // Évite de spammer Discord s'il n'y a rien
  }

  // 3. Envoie le récapitulatif sur Discord
  const payload = {
    username: 'M8 Tracker',
    embeds: [{
      title: 'Actualités & Matchs — Gentle Mates (M8)',
      color: 0xffd700, // Couleur Or/Noir style M8
      fields,
      timestamp: new Date().toISOString()
    }]
  };

  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  console.log('Récapitulatif M8 envoyé sur Discord !');
}

run();
