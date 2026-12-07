# NextMatch

Calendrier des matchs des équipes que tu suis, sans compte. Web app Next.js, livrée aussi en application de bureau Windows.

- **Football** : Premier League, LaLiga, Serie A, Bundesliga, Ligue 1
- **League of Legends** : LEC, LCK, LPL
- **Formule 1** : toutes les séances (essais, qualifications, sprint, course), pilotes et écuries suivables

Pages : calendrier des prochains matchs, récap des derniers résultats, choix des équipes, fiche d'une équipe, paramètres. Les équipes suivies sont gardées dans le navigateur. Une notification peut prévenir 5, 15, 30 ou 60 min avant un match.

## Application de bureau (Windows)

Lancer `Installer NextMatch.bat` : il installe les dépendances, construit l'app et ouvre l'installeur (`dist\NextMatch-Setup-x.y.z.exe`). [Node.js](https://nodejs.org/fr/download) LTS est nécessaire pour la construction uniquement.

- Au lancement, une fenêtre demande la clé football-data.org (modifiable ensuite dans Paramètres ou via l'icône de la zone de notification).
- Fermer la fenêtre laisse l'app tourner dans la zone de notification pour les alertes.
- `dist\NextMatch-Portable-x.y.z.exe` : version sans installation.
- Réglages et journaux : `%APPDATA%\calendrier-sport\` (`config.json`, `server.log`).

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
| F1 | [Jolpica](https://github.com/jolpica/jolpica-f1) et [OpenF1](https://openf1.org/) | Sans clé. Réponses gardées sur disque en secours (`NEXTMATCH_CACHE_DIR`). |

Tous les appels passent par la route serveur `/api/data`, qui cache les clés et limite les requêtes. Une source en panne n'empêche pas les autres de s'afficher.

## Limites

- Dans le navigateur, les alertes ne partent que si l'onglet est ouvert. Dans l'app de bureau, tant que l'app tourne.
- En LoL, peu ou pas de matchs entre novembre et janvier (intersaison).
