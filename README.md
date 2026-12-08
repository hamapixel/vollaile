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

## P02 — Comptes et exploitations
Inscription avec téléphone malien et mot de passe (10 caractères minimum et validateurs Django), création atomique d'une exploitation, connexion par session Django, CSRF, profil et déconnexion. Le tableau de bord authentifié n'utilise pas les données fictives de P01 ; la démonstration reste séparée. Un propriétaire par exploitation à cette étape ; employés et permissions fines viendront ensuite. Le téléphone n'est pas vérifié par SMS. La récupération de mot de passe nécessite un canal de vérification qui n'est pas encore intégré. Le limiteur local de tentatives doit passer à un cache partagé avec une configuration fiable du proxy avant production. Les cookies Secure sont désactivés en développement HTTP : configurer HTTPS, SECURE_COOKIES=1, hosts et origines avant déploiement. Aucun déploiement public ne doit utiliser les réglages de développement.

## P03 — Fermes, poulaillers et lots
Créer une ferme, un poulailler puis un lot via Accueil ou Lots. Les informations facultatives restent repliées. Les références, âges et effectifs initiaux sont calculés côté serveur. Les créations sont isolées par exploitation et la capacité cumulée est contrôlée dans une transaction. Les effectifs sont actuellement les effectifs d'arrivée : mortalité, transferts, corrections, clôture et ventes seront implémentés dans les phases métier suivantes ; aucune opération fictive n'est enregistrée. La capacité est bloquante. La vue est globale à l'exploitation.
