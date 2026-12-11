# NextMatch

Calendrier des matchs des équipes que tu suis, sans compte. Web app Next.js, livrée aussi en application de bureau Windows.

- **Football** : Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, Ligue des champions, Ligue Europa (via ESPN, sans clé)
- **League of Legends** : LEC, LCK, LPL, et les compétitions internationales (First Stand, MSI, Esports World Cup, Worlds)
- **Formule 1** : toutes les séances (essais, qualifications, sprint, course), pilotes et écuries suivables

Pages : calendrier des prochains matchs, choix des équipes, fiche d'une équipe, récap des derniers résultats (filtrable par sport), fantasy (à venir), paramètres. Les équipes suivies sont gardées dans le navigateur. Une notification peut prévenir 5, 15, 30 ou 60 min avant un match.

## Application de bureau (Windows)

Lancer `Installer NextMatch.bat` : il installe les dépendances, construit l'app et ouvre l'installeur (`dist\NextMatch-Setup-x.y.z.exe`). [Node.js](https://nodejs.org/fr/download) LTS est nécessaire pour la construction uniquement.

- Au lancement, une fenêtre demande quelle version ouvrir : **complète** (vraies données, clé football-data.org) ou **démo** (données fictives, sans clé ni connexion). On peut en changer via l'icône de la zone de notification.
- Depuis le code source, double-cliquer `Lancer NextMatch.bat` : il construit l'app si le code a changé puis l'ouvre.
- Fermer la fenêtre quitte complètement l'app (serveur compris) : rien ne reste en arrière-plan. Les alertes ne partent que tant que l'app est ouverte.
- `dist\NextMatch-Portable-x.y.z.exe` : version sans installation.
- Réglages et journaux : `%APPDATA%\NextMatch\` (`config.json`, `server.log`).

## Développement

```bash
npm install
cp .env.example .env.local   # renseigner FOOTBALL_DATA_API_KEY
npm run dev                  # http://localhost:3000
```

| Commande | Effet |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run app` | construit puis ouvre l'app de bureau |
| `npm run app:start` | rouvre l'app de bureau sans reconstruire |
| `npm run dist` | installeur et version portable dans `dist/` |

## Sources de données

| Sport | Source | Notes |
| --- | --- | --- |
| Football | [football-data.org](https://www.football-data.org/) | Clé gratuite (`FOOTBALL_DATA_API_KEY`). Sans clé, le foot n'apparaît pas. Cache 10 min. |
| LoL | API de lolesports.com | Non officielle, clé publique intégrée (`LOLESPORTS_API_KEY` pour la remplacer). Cache 5 min. |
| Rocket League | [Liquipedia](https://liquipedia.net/rocketleague/) | Sans clé. 24 équipes suivies : les participants du Kick-Off RLCS 2027, toutes régions (liste dans `src/lib/leagues.ts`). Une seule requête toutes les 15 min, copie sur disque en secours. Données sous licence CC-BY-SA. |
| F1 | [Jolpica](https://github.com/jolpica/jolpica-f1) et [OpenF1](https://openf1.org/) | Sans clé. Réponses gardées sur disque en secours (`NEXTMATCH_CACHE_DIR`). |

Tous les appels passent par la route serveur `/api/data`, qui cache les clés et limite les requêtes. Une source en panne n'empêche pas les autres de s'afficher.

## Limites

- Dans le navigateur, les alertes ne partent que si l'onglet est ouvert. Dans l'app de bureau, tant que l'app tourne.
- En LoL, peu ou pas de matchs entre novembre et janvier (intersaison).
