# Atelier de procédures – serveur

Application web (graphes de procédures, assistant IA) avec **PostgreSQL**, **comptes** et **droits par projet**.

## Architecture
- `app/` : interface (HTML/JS sans dépendance), servie par le serveur.
- `server/` : Node.js (Express + `pg`). API REST, sessions par cookie HttpOnly, mots de passe hachés (scrypt),
  clés d'API d'IA chiffrées (AES-256-GCM) et **jamais envoyées au navigateur** : les appels OpenAI / Gemini / DeepSeek / Mistral / Claude passent par le serveur.
- PostgreSQL : utilisateurs, sessions, projets, procédures (JSONB), historique des versions (30 par procédure),
  conversations (privées à chaque utilisateur), réglages, journal d'audit. Le schéma (`server/db/schema.sql`) s'applique tout seul au démarrage.

## Démarrage local
```powershell
cd server
npm install
copy .env.example .env      # puis renseignez DATABASE_URL et APP_SECRET
npm start                   # http://localhost:3000
```
Au premier lancement, la page demande de créer le **compte administrateur**.

## En ligne (Docker)
Copiez `server/.env.docker.example` en `server/.env.docker` (`APP_SECRET`, `POSTGRES_PASSWORD`, et `COOKIE_SECURE=true` + `TRUST_PROXY=true` derrière HTTPS), puis `docker compose up -d --build`.
Placez un reverse proxy HTTPS (Caddy, nginx, Render, Railway…) devant le port 3000. **N'exposez jamais l'application en HTTP sur Internet.**
Une base PostgreSQL hébergée (Neon, Supabase, RDS…) fonctionne aussi : `DATABASE_URL=...` et `PGSSL=true`.

## Rôles
- **Administrateur** (global) : crée les comptes, configure l'IA (fournisseur, clé, modèle), voit tous les projets et le journal.
- **Utilisateur** : crée ses projets, accède à ceux qu'on lui partage.
- Par projet : **propriétaire** (partage, supprime), **éditeur** (modifie, utilise l'IA), **lecteur** (consulte, exporte).

## Sauvegarde
`pg_dump` de la base suffit (les clés d'IA y sont chiffrées avec `APP_SECRET` : conservez-le séparément).

## Tests
Base vide + serveur lancé : `node test/api.test.js` (comptes, droits, versions, conflits, secrets).
`node test/fake-openai.js` simule un fournisseur d'IA compatible OpenAI (port 4000) pour essayer l'assistant sans clé.
