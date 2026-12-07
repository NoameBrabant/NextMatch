# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Projet

NextMatch : calendrier des matchs des équipes suivies (football, LoL esports, Formule 1), sans compte. C'est une app Next.js 16 (App Router, React 19, Tailwind 4), livrée aussi comme app de bureau Windows (Electron) qui embarque le serveur Next en mode standalone. L'interface, les commentaires et les messages d'erreur sont en **français** : garder cette langue.

## Commandes

```bash
npm run dev          # serveur de dev Next sur http://localhost:3000
npm run lint         # ESLint (config eslint-config-next + TS)
npm run build        # next build (sortie .next/standalone)
npm run build:app    # next build + scripts/prepare-standalone.mjs (copie static/public, retire les .env)
npm run app          # build:app puis lance Electron
npm run app:start    # relance Electron sans reconstruire
npm run dist         # installeur NSIS + version portable dans dist/ (electron-builder --win)
```

Il n'y a **pas de tests** dans le projet. Pour vérifier un changement : `npm run lint`, `npx tsc --noEmit`, puis lancer `npm run dev`.

Variables d'environnement (`.env.local`, modèle dans `.env.example`) : `FOOTBALL_DATA_API_KEY` (sans elle, seuls LoL et F1 s'affichent) et `LOLESPORTS_API_KEY` en option. `NEXTMATCH_CACHE_DIR` change le dossier du cache disque F1.

## Architecture

### Flux de données

Tout passe par **une seule route serveur**, `src/app/api/data/route.ts`. Elle appelle en parallèle les trois clients de `src/lib/` et renvoie un `DataResponse` : `matches` (foot et LoL triés), `teams`, `f1` (séparé) et `errors`. Le type `DataResponse` est exporté par la route et importé côté client.

- Chaque client renvoie un `SourceResult<T>` (`{ data, error }`). Une source en panne remonte un message lisible dans `errors` sans casser les autres. Respecter ce contrat quand on ajoute une source.
- `src/lib/cache.ts` (`cached(key, ttl, load)`) : cache mémoire côté serveur avec déduplication des requêtes en cours. En cas d'erreur, il ressert la dernière valeur connue. Il est indispensable à cause des limites d'API (football-data.org : 10 req/min, 1 requête par championnat, TTL 10 min ; LoL : 5 min).
- `src/lib/http.ts` (`fetchJson`) : timeout, nouvelles tentatives sur erreur réseau, 429 et 5xx, avec respect de `Retry-After` et `X-RequestCounter-Reset`. Les modules serveur importent `"server-only"`.
- **F1** (`f1.ts`) : la source principale est Jolpica (successeur d'Ergast, sans clé, protégé par Cloudflare), complétée par OpenF1. Les requêtes Jolpica passent dans une file (une à la fois, espacées). Les réponses sont aussi gardées sur disque (`os.tmpdir()/nextmatch-cache`) et resservies si l'API répond 403 ou 429. Dans ce cas, Jolpica est mis en pause 10 min.
- `src/app/api/logo/route.ts` relaie les logos (liste blanche d'hôtes) pour lire leur couleur dominante sans blocage CORS (`src/lib/teamColor.ts`).

### Modèle

`src/lib/types.ts` définit `Sport = "foot" | "lol" | "f1"`.

- Foot et LoL produisent des `Match` (home/away).
- La F1 produit des `F1Session`, qui contiennent les résultats et les ids des `participants`.
- Les pilotes et écuries F1 sont aussi des `Team` (`kind: "driver" | "constructor"`), ce qui permet de les suivre comme des équipes.
- Les ids d'équipes sont préfixés par sport (`foot-57`, `lol-G2`…).
- `src/lib/events.ts` unifie les deux formes en `CalendarEvent = Match | F1Session` (garde de type `isSession`). C'est ce type qu'utilisent le calendrier et les alertes.
- Les ligues suivies sont codées en dur dans `src/lib/leagues.ts`.

### Client

`src/components/AppProvider.tsx` est le contexte global. Il récupère `/api/data` toutes les 2 min et expose les équipes suivies, `myMatches` et `mySessions` (filtrés sur les favoris), ainsi que les réglages d'alerte.

L'état persistant est dans le **localStorage**, via `useStored` (`src/lib/storage.ts`, basé sur `useSyncExternalStore`, synchronisé entre composants et onglets). Clés utilisées : `cs:followed`, `cs:alerts`, `cs:notified`, `cs:view`, `nm:team-colors`.

`Notifier.tsx` vérifie toutes les 30 s s'il faut envoyer une notification. Il utilise `window.desktop` (`src/lib/desktop.ts`) dans Electron, sinon les notifications du navigateur et le service worker `public/sw.js`.

Pages : `/` (calendrier), `/recap`, `/equipes`, `/equipes/[id]` (vue `TeamView` ou `F1TeamView`), `/parametres`.

`next.config.ts` : `output: "standalone"`, `cacheComponents: true` (d'où les `await connection()` dans les routes API), images non optimisées (sharp exclu volontairement pour alléger l'installeur).

### App de bureau (Electron)

- `electron/main.js` lance `.next/standalone/server.js` comme sous-processus Node (`ELECTRON_RUN_AS_NODE`) sur `127.0.0.1`. Le port est **fixe, 47821 de préférence** : le localStorage dépend de l'origine, donc changer le port ferait perdre les équipes suivies.
- La clé football-data.org est saisie dans la fenêtre de lancement (`electron/launcher.*`) et stockée dans `%APPDATA%\calendrier-sport\config.json`. Elle est passée au serveur par variable d'environnement. Les journaux du serveur sont dans `server.log` du même dossier.
- `preload.js` expose `window.desktop` (`notify`, `editKey`, `setTheme`). Il faut garder `DesktopApi` dans `src/lib/desktop.ts` en accord avec lui.
- Empaquetage : `scripts/prepare-standalone.mjs` (après `next build`) et `scripts/after-pack.cjs` (copie à la main les `node_modules` du serveur, qu'electron-builder ignore dans `extraResources`).
- Les fichiers `.env` ne doivent jamais être embarqués dans l'installeur.
- `Lancer NextMatch.bat` + `launcher/launcher.ps1` forment un ancien lanceur sans Electron (fenêtre PowerShell, port 3000, écrit dans `.env.local`, profil navigateur `.app-profile/`).

## Environnement

- Windows. Dépôt GitHub : `NoameBrabant/NextMatch`, branche `main` (remote `origin`).
