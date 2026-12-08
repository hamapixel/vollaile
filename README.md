# Aviculture Mali

Application Mobile First de gestion avicole. Dépôt technique : vollaile.

## P01 — Fondation
Django, PostgreSQL, React/TypeScript, Vite, Docker Compose. Première interface de démonstration inspirée de la maquette : accueil, lots, saisie, vaccins et ventes. Les données de démonstration sont fictives et restent en mémoire ; aucune donnée métier n'est enregistrée par le serveur à cette phase.

## Démarrage local (PowerShell)
```powershell
Copy-Item .env.example .env
docker compose up -d --build
docker compose ps
docker compose exec backend python manage.py check
docker compose exec backend python manage.py test
docker compose exec frontend npm test
docker compose exec frontend npm run build
```

- Frontend : http://localhost:8060
- API : http://localhost:8061/api/v1/health/ready/
- Ports configurables dans .env.
- Les paramètres et mots de passe de .env.example sont exclusivement destinés au développement local. Ne pas déployer cette configuration en production.
- Les dépendances frontend seront verrouillées dans un package-lock.json généré et vérifié lors de la validation locale.

## Suite
P02 authentification et isolation des exploitations ; P03 poulaillers et lots ; P04 saisie quotidienne (chair, pondeuses) ; P05 santé et stocks ; P06 couvoir ; P07 ventes et finances ; P08 rapports ; P09 SaaS et finalisation commerciale. La sécurité et les tests accompagnent chaque phase.
