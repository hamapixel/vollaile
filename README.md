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

## P04 — Saisie quotidienne
Accueil → Saisir la journée (ou onglet Saisie). Choisir lot et date, saisir les œufs pour les pondeuses, aliment en kg, mortalité ; pesée et observations facultatives. Une seule fiche par lot et date, correction versionnée, historique des 14 dernières saisies et historique technique des versions. Les effectifs et l'occupation sont recalculés côté serveur à partir des pertes cumulées, dans les limites de P04 (pas encore de ventes/transferts). Le taux de ponte utilise les œufs récoltés / effectif en début de journée ; ce n'est pas une mesure de ponte exacte si la récolte est décalée. Les quantités d'aliment sont stockées en grammes entiers. Les œufs commercialisables sont des quantités produites, pas encore des stocks. Les mouvements de stock et coûts de consommation seront intégrés en P05. Les vaccins et ventes ne sont pas encore disponibles.

### Rapport journalier P04
Après enregistrement, le détail en lecture seule affiche les données confirmées par le serveur : date, lot, ferme, poulailler, effectifs, mortalité, production et taux de ponte pour les pondeuses, aliment, pesées et observations. Depuis l’historique, ouvrir les détails puis Modifier si nécessaire. Imprimer / PDF ouvre la boîte d’impression du navigateur (A4 portrait), sans service PDF serveur. L’historique rapide reste limité aux 14 dernières saisies ; une date antérieure peut être sélectionnée directement.

## P05 — Santé et stocks
Menu Plus → Stocks ou Vaccins. Stocks centralisés par exploitation, aliments en grammes côté serveur et kg à l'écran ; produits sanitaires en unités (choisir une unité cohérente, par exemple doses). Entrées/sorties motivées, seuils et 50 derniers mouvements. Saisie quotidienne : choisir un aliment pour déduire son stock automatiquement ; une correction crée uniquement les mouvements de différence, y compris en cas de changement d'aliment. Les saisies historiques restent hors stock par défaut ; ne pas les réaffecter sans vérifier les inventaires. Une saisie hors stock est explicitement signalée. Les œufs commercialisables cumulés sont une production, pas un stock disponible avant P07. Calendrier sanitaire manuel selon protocole vétérinaire, statuts calculés, confirmation d'un soin avec consommation de produit facultative, sans double déduction. Pas de protocole universel ni notifications push. Valorisation des stocks et coûts, gestion des péremptions et inventaires avancés restent à intégrer. 

## P06 — Couvoir
Module réservé aux exploitations ayant sélectionné Couvoir à l'inscription. Réception, une incubation par réception, relevé manuel quotidien, un mirage complet facultatif, clôture avec bilan exhaustif et création atomique du lot viable dans un poulailler choisi. Les œufs non éclos incluent ceux écartés au mirage ; le taux d'éclosion inclut les poussins viables et non viables, le taux viable est séparé. Dates de transfert et éclosion prévisionnelles saisies manuellement. Les œufs conformes non incubés restent affichés comme quantité non utilisée, sans réallocation automatique. Pas de capteurs, de pilotage de couveuse, de capacité par couveuse, de correction des opérations clôturées, ni de coût d'incubation à ce stade. Les relevés ne constituent pas un protocole vétérinaire.

## P07 — Ventes et dépenses
Ventes à date du jour, un lot et un produit par vente. Œufs à l’unité/plateau/carton (conversion renseignée pour chaque vente), volailles à l’unité ou au kg (nombre de têtes et poids total réel obligatoires). Montants entiers FCFA, arrondi au franc le plus proche pour le poids. Encaissements initiaux et paiements complémentaires enregistrés manuellement, pas de paiement en ligne. Vente à crédit avec nom du client. Les stocks d’œufs proviennent des récoltes commercialisables moins ventes ; pertes ultérieures, annulations, retours et corrections de ventes non disponibles. Effectif recalculé avec ventes et mortalité ; par convention production et pertes précèdent les ventes d’une même date, sans chronologie intrajournalière. Dépenses payées saisies manuellement, éventuellement affectées à un lot ; pas de valorisation automatique des stocks, ni bénéfice comptable exact. Ne pas saisir deux fois les mêmes achats. Solde de flux = encaissements moins dépenses enregistrées, pas solde bancaire ni bénéfice. Dernières 100 ventes et toutes les créances ouvertes affichées ; 100 dernières dépenses, totaux exhaustifs. Suivi par lot : ventes moins dépenses affectées, indicateur partiel hors coûts non saisis et charges générales. Les documents imprimés sont des reçus internes, pas des factures fiscales certifiées.

### P07 — Bilan filtré et détails
Le bilan interroge le serveur sur une période inclusive (aujourd'hui, semaine depuis lundi, mois depuis le premier, ou période personnalisée de 366 jours maximum). Les ventes suivent la date de vente ; les versements suivent leur date réelle, même pour une vente antérieure. Les créances affichées sont le solde actuel global, non le solde historique à la fin de la période. Les dépenses par lot et charges générales sont séparées. Graphiques calculés à partir des agrégats serveur. Impression A4 portrait/paysage via le navigateur, pas de génération PDF serveur. Les listes de dépenses restent limitées aux 100 dernières ; les totaux sont exhaustifs.

## P08 — Rapports et notifications
Rapport de production par lot ou exploitation, dates inclusives jusqu’à aujourd’hui (366 jours maximum). Effectif d’ouverture + arrivées − mortalité − ventes = effectif de clôture, calculé à partir du registre. Les journées sans saisie ne sont pas des journées de production nulle confirmée ; seules les opérations enregistrées figurent au détail. Poids moyen des pesées enregistrées, pondéré par le nombre pesé. Impression A4 et export CSV. Centre de notifications calculé à la consultation : soins à échéance dans les 7 jours ou en retard, stocks faibles, créances ouvertes (sans présumer d'une échéance), dates prévisionnelles du couvoir. Les alertes disparaissent quand la condition est résolue, sauf dates de transfert du couvoir (pas de confirmation de transfert en P06), qui restent jusqu'à la clôture. Pas de push/SMS, ni historique persistant de lecture. La cloche indique les alertes actives et non les non-lues.

### P08 — Paramètres des documents et aperçu interne
Le propriétaire configure le logo (PNG/JPEG/WebP, 1 Mo max, réencodé côté serveur), nom commercial, adresse, téléphone, email, NIF, RCCM et pied de page. Les paramètres sont isolés par exploitation et conservés en base. L’aperçu interne précède l’impression système et la sauvegarde PDF du navigateur. Les documents existants utilisent les coordonnées actuelles, pas un instantané historique ; les reçus ne sont pas des factures fiscales certifiées.

## P09 — Commercialisation
Essai de 14 jours calendaires, date de fin incluse (comptes existants : nouveau délai à la migration). Plans mensuel/annuel gérés manuellement par le Superadmin, aucun tarif ni paiement en ligne imposé. Expiration/suspension : consultation et export autorisés, écritures métier et réglages documentaires refusés par le serveur. Administration Django réservée aux superutilisateurs, à ouvrir dans un profil navigateur distinct de celui de l'éleveur. Aucun droit d'édition des données métier dans cet espace ; journal Django des changements d'abonnement. Voir DEPLOYMENT.md pour la préparation production.

### Offres commerciales Aviculture
Une seule version fonctionnelle PRO : essai gratuit 14 jours, PRO Mensuel et PRO Annuel. Toutes les offres donnent les mêmes fonctionnalités selon les activités de l'exploitation, sans quota commercial de fermes, poulaillers ou lots. Les codes existants trial/monthly/annual et les tarifs enregistrés sont conservés. Les durées et les prix distinguent les offres ; activation manuelle après vérification du dépôt.


### Organisation du frontend

Les composants React (`.tsx`), les règles métier et appels API (`.ts`) et les styles (`.css`) sont séparés. Le fichier `frontend/src/styles.css` importe les feuilles thématiques de `frontend/src/styles/` dans un ordre stable pour conserver la cascade et l'impression. Vite regroupe et minifie ces styles en production. Les pages publiques, l’administration et l’espace connecté sont chargés séparément ; les écrans métier de l’espace connecté utilisent `React.lazy` et une attente locale `Suspense`. Vérifier les tailles avec `npm run build` et la navigation réelle sur téléphone avant fusion.
