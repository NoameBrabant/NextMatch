# Calendrier Sport

Web app (style Spotify / Discord) pour suivre les matchs de tes équipes :

- **Football** : Premier League, LaLiga, Serie A, Bundesliga, Ligue 1
- **League of Legends** : LEC, LCK, LPL

Fonctionnalités :

- ⭐ **Équipes** : choisis les équipes à suivre (gardées dans ton navigateur, pas de compte)
- 📅 **Calendrier** : les prochains matchs de tes équipes (ou de toutes les ligues), le prochain match mis en avant
- 📊 **Récap** : les derniers résultats et la forme (V / N / D) de chaque équipe
- 🔔 **Alertes** : notification du navigateur 5, 15, 30 ou 60 min avant le début d'un match

## Démarrer

```bash
npm install
cp .env.example .env.local   # puis renseigne FOOTBALL_DATA_API_KEY
npm run dev
```

Ouvre http://localhost:3000.

Pour voir l'interface sans aucune clé, mets `DEMO_MODE=1` dans `.env.local` : l'app affiche des matchs fictifs.

## Sources de données

| Sport | Source | Notes |
| --- | --- | --- |
| Football | [football-data.org](https://www.football-data.org/) | Clé gratuite. 10 requêtes/min, scores légèrement différés. L'app fait 1 requête par championnat, mise en cache 10 min. |
| LoL | API du site lolesports.com (`esports-api.lolesports.com`) | Non officielle, sans inscription. Clé publique du site intégrée, modifiable via `LOLESPORTS_API_KEY`. Cache 5 min. |

Les appels aux API passent par le serveur Next.js (`/api/data`), ce qui cache les clés et évite de dépasser les limites.

## Architecture

```
src/
  app/
    api/data/route.ts     agrège foot + LoL, renvoie matchs et équipes
    page.tsx              Calendrier
    recap/                Récap des résultats
    equipes/              Choix des équipes + page d'une équipe
    parametres/           Réglages des alertes
  components/
    AppProvider.tsx       données, équipes suivies, réglages (localStorage)
    Notifier.tsx          vérifie toutes les 30 s et envoie les notifications
    Sidebar.tsx, MatchCard.tsx, ...
  lib/
    football.ts           client football-data.org
    lolesports.ts         client lolesports.com
    cache.ts              cache mémoire côté serveur
public/sw.js              service worker (app installable + notifications)
```

## Limites de la v1 et pistes v2

- Les alertes partent quand l'app est ouverte ou installée (PWA). Pour être prévenu app fermée : comptes utilisateurs + base de données + Web Push envoyé par un job planifié (le service worker gère déjà l'événement `push`).
- En LoL, l'intersaison va de novembre à janvier : peu ou pas de matchs pendant cette période.

## Déploiement

Le plus simple : [Vercel](https://vercel.com/new), en important le dépôt et en ajoutant `FOOTBALL_DATA_API_KEY` dans les variables d'environnement.
