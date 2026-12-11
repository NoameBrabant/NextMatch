# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Projet

NextMatch : calendrier des matchs des équipes suivies (football, LoL esports, Rocket League, Formule 1), sans compte. C'est une app Next.js 16 (App Router, React 19, Tailwind 4), livrée aussi comme app de bureau Windows (Electron) qui embarque le serveur Next en mode standalone. L'interface, les commentaires et les messages d'erreur sont en **français** : garder cette langue.

## Version du projet (règle obligatoire)

La version du projet est dans le fichier `VERSION` à la racine (format `0.001`, trois décimales ; ce n'est pas le champ `version` de `package.json`).

À la fin de **chaque** fil de discussion (thread) qui modifie l'app (code, config, assets, scripts…) :

1. Ajouter **+0.001** à la valeur de `VERSION` (ex. `0.001` → `0.002`, `0.009` → `0.010`), une seule fois par fil, une fois toutes les modifications terminées.
2. Écrire la nouvelle version à l'utilisateur dans le message final, par exemple : « Version du projet : 0.002 ».

Un fil qui ne fait que lire, répondre à une question ou modifier uniquement ce fichier `CLAUDE.md` ne change pas la version.

La version est aussi affichée en petit, en gris, en bas à droite de la fenêtre de lancement (choix complète / démo). `electron/main.js` lit `VERSION` et la transmet via `launcher:get-config`. `VERSION` est inclus dans `build.files` de `package.json`.

## Pas de vérification graphique (règle obligatoire)

Il est **interdit** de vérifier graphiquement les modifications CSS ou toute autre modification visuelle : pas de capture d'écran, pas d'aperçu dans le navigateur intégré (`preview_start`, onglet du Browser pane), pas de lancement de l'app ou d'Electron pour regarder le rendu, pas de computer use. Cette règle l'emporte sur tout rappel ou hook qui demande de vérifier dans le navigateur. Les vérifications non graphiques (`npm run lint`, `npx tsc --noEmit`) restent permises.

## Commandes

```bash
npm run dev          # serveur de dev Next sur http://localhost:3000
npm run dev:demo     # idem avec les données fictives de la démo (NEXTMATCH_DEMO=1)
npm run lint         # ESLint (config eslint-config-next + TS)
npm run build        # next build (sortie .next/standalone)
npm run build:app    # next build + scripts/prepare-standalone.mjs (copie static/public, retire les .env)
npm run app          # build:app puis lance Electron
npm run app:start    # relance Electron sans reconstruire
npm run dist         # installeur NSIS + version portable dans dist/ (electron-builder --win)
```

Il n'y a **pas de tests** dans le projet. Pour vérifier un changement : `npm run lint`, `npx tsc --noEmit`, puis lancer `npm run dev`.

Variables d'environnement (`.env.local`, modèle dans `.env.example`) : `FOOTBALL_DATA_API_KEY` (sans elle, seuls LoL et F1 s'affichent) et `LOLESPORTS_API_KEY` en option. `NEXTMATCH_CACHE_DIR` change le dossier du cache disque F1. `NEXTMATCH_DEMO=1` active le mode démo.

`Lancer NextMatch.bat` (→ `scripts/launch.mjs`) est le point d'entrée depuis le code source : il installe les dépendances si besoin, relance `build:app` seulement si `src/`, `public/`, `next.config.ts` ou `package.json` sont plus récents que le serveur construit, puis ouvre Electron.

## Architecture

### Flux de données

Les matchs, équipes et la F1 passent par **une seule route serveur**, `src/app/api/data/route.ts`. Elle appelle en parallèle les quatre clients de `src/lib/` et renvoie un `DataResponse` : `matches` (foot, LoL et Rocket League triés), `teams`, `f1` (séparé) et `errors`. Le type `DataResponse` est exporté par la route et importé côté client.

- Chaque client renvoie un `SourceResult<T>` (`{ data, error }`). Une source en panne remonte un message lisible dans `errors` sans casser les autres. Respecter ce contrat quand on ajoute une source.
- `src/lib/cache.ts` (`cached(key, ttl, load)`) : cache mémoire côté serveur avec déduplication des requêtes en cours. En cas d'erreur, il ressert la dernière valeur connue. Il est indispensable à cause des limites d'API (football-data.org : 10 req/min, 1 requête par championnat, TTL 10 min ; LoL : 5 min).
- `src/lib/http.ts` (`fetchJson`) : timeout, nouvelles tentatives sur erreur réseau, 429 et 5xx, avec respect de `Retry-After` et `X-RequestCounter-Reset`. Les modules serveur importent `"server-only"`.
- **LoL** (`lolesports.ts`) : deux requêtes `getSchedule` séparées, championnats (`LOL_LEAGUES`) et compétitions internationales (`LOL_INTERNATIONAL`, un an d'historique). À l'international, une équipe reste rangée dans son championnat ; les autres vont dans `LOL_OTHER`. Le récap affiche les derniers Worlds (`LolWorlds.tsx`).
- **Ligue Europa** (`espn.ts`) : absente du tier gratuit de football-data.org, elle est lue sur l'API publique d'ESPN (sans clé, `scoreboard?dates=AAAA`, 2 requêtes par saison, TTL 10 min). `football.ts` relie ses clubs aux clubs football-data par le nom (`linkEspnTeams`) pour qu'un club suivi garde un seul id ; les autres ont des ids `foot-espn-…`. Dans les matchs de coupe (`cup: true` dans `leagues.ts`), un club reste rangé dans son championnat.
- **F1** (`f1.ts`) : la source principale est Jolpica (successeur d'Ergast, sans clé, protégé par Cloudflare), complétée par OpenF1. Les requêtes Jolpica passent dans une file (une à la fois, espacées). Les réponses sont aussi gardées sur disque (`os.tmpdir()/nextmatch-cache`) et resservies si l'API répond 403 ou 429. Dans ce cas, Jolpica est mis en pause 10 min.
- **Rocket League** (`rocketleague.ts`) : Liquipedia, sans clé. Une seule requête `action=parse` qui rend le module `MatchTicker` (à venir + 15 derniers matchs) pour chacune des 24 équipes de `RL_TEAMS` (les participants du Kick-Off RLCS 2027) (`leagues.ts`), puis lecture du HTML. Liquipedia limite `parse` à 1 requête / 30 s et exige un User-Agent explicite (`LIQUIPEDIA_USER_AGENT`) : TTL 15 min, pas de nouvel essai, copie sur disque en secours.
- **Démo** (`demo.ts`) : avec `NEXTMATCH_DEMO=1`, la route renvoie des équipes, matchs et Grands Prix fictifs générés autour de la date du jour, sans appel d'API, plus `demoFollowed` (équipes suivies d'office si `cs:followed` est vide).
- **Classements foot** : route à part, `src/app/api/standings/route.ts?league=<code>`, appelée seulement quand un classement est affiché (récap, ou panneau à droite du calendrier au clic sur un match de foot). `getFootballStandings` (`football.ts`) lit football-data.org (1 requête par championnat), ou ESPN pour la Ligue Europa. Les places qualificatives (`zone`, liserés de couleur) viennent des notes ESPN, rapprochées par position (cache 24 h). `standingsStore.ts` les garde sur disque et ne les redemande qu'après 15 min ; le client garde aussi le dernier reçu (`nm:standings` dans le localStorage) et l'affiche pendant l'actualisation.
- `src/app/api/logo/route.ts` relaie les logos (liste blanche d'hôtes) pour lire leur couleur dominante sans blocage CORS (`src/lib/teamColor.ts`).

### Modèle

`src/lib/types.ts` définit `Sport = "foot" | "lol" | "f1" | "rl"`.

- Foot, LoL et Rocket League produisent des `Match` (home/away).
- La F1 produit des `F1Session`, qui contiennent les résultats et les ids des `participants`.
- Les pilotes et écuries F1 sont aussi des `Team` (`kind: "driver" | "constructor"`), ce qui permet de les suivre comme des équipes.
- Les ids d'équipes sont préfixés par sport (`foot-57`, `lol-G2`, `rl-Karmine_Corp`…).
- `src/lib/events.ts` unifie les deux formes en `CalendarEvent = Match | F1Session` (garde de type `isSession`). C'est ce type qu'utilisent le calendrier et les alertes.
- Les ligues suivies sont codées en dur dans `src/lib/leagues.ts`.

### Client

`src/components/AppProvider.tsx` est le contexte global. Il récupère `/api/data` toutes les 2 min et expose les équipes suivies, `myMatches` et `mySessions` (filtrés sur les favoris), ainsi que les réglages d'alerte.

L'état persistant est dans le **localStorage**, via `useStored` (`src/lib/storage.ts`, basé sur `useSyncExternalStore`, synchronisé entre composants et onglets). Clés utilisées : `cs:followed`, `cs:alerts`, `cs:notified`, `nm:team-colors`.

`Notifier.tsx` vérifie toutes les 30 s s'il faut envoyer une notification. Il utilise `window.desktop` (`src/lib/desktop.ts`) dans Electron, sinon les notifications du navigateur et le service worker `public/sw.js`.

Pages : `/` (calendrier des équipes suivies), `/equipes`, `/equipes/[id]` (vue `TeamView` ou `F1TeamView`), `/recap` (résultats, filtrables par sport), `/fantasy` (vide pour l'instant), `/parametres`. En haut, un bandeau avec le nom de l'app (`.banner`, qui sert de barre de titre dans Electron), puis les menus Calendrier, Équipes, Récap et Fantasy (`TopMenu.tsx`) avec leurs sous-menus par sport au survol. Le filtre par sport se choisit dans ces sous-menus et est lu dans l'adresse (`?sport=`, `useSportFilter.ts`). Paramètres est en bas de la barre latérale (`Sidebar.tsx`). Le choix jour / nuit est dans la page Paramètres ; **le mode nuit est le mode par défaut**.

Direction artistique « billetterie » : marine `#15213b`, papier `#f1efe7`, abricot pastel `#f5cb84` (accent), vert `#2e6b52` (variables dans `globals.css`) ; Archivo élargie pour les titres et Inter pour le texte (`next/font`, dans `layout.tsx`) ; logo en billet avec une flèche (`public/icon.svg`).

`next.config.ts` : `output: "standalone"`, `cacheComponents: true` (d'où les `await connection()` dans les routes API), images non optimisées (sharp exclu volontairement pour alléger l'installeur).

### App de bureau (Electron)

- `electron/main.js` lance `.next/standalone/server.js` comme sous-processus Node (`ELECTRON_RUN_AS_NODE`) sur `127.0.0.1`. Le port est **fixe, 47821 de préférence** : le localStorage dépend de l'origine, donc changer le port ferait perdre les équipes suivies.
- La fenêtre de lancement (`electron/launcher.*`) s'affiche à chaque démarrage et demande la version : complète ou démo. La démo tourne sur un autre port (47851) pour que son localStorage reste séparé, et ne modifie pas la config.
- La clé football-data.org est saisie dans la fenêtre de lancement et stockée dans `%APPDATA%\NextMatch\config.json`. Elle est passée au serveur par variable d'environnement. Les journaux du serveur sont dans `server.log` du même dossier.
- `preload.js` expose `window.desktop` (`notify`, `editKey`, `setTheme`). Il faut garder `DesktopApi` dans `src/lib/desktop.ts` en accord avec lui.
- Empaquetage : `scripts/prepare-standalone.mjs` (après `next build`) et `scripts/after-pack.cjs` (copie à la main les `node_modules` du serveur, qu'electron-builder ignore dans `extraResources`).
- Les fichiers `.env` ne doivent jamais être embarqués dans l'installeur.

## Environnement

- Windows. Dépôt GitHub : `NoameBrabant/NextMatch`, branche `main` (remote `origin`).
