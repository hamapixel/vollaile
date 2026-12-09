# Aviculture Mali — préparation production

## Avant toute publication
- Choisir le domaine réel et les tarifs mensuel/annuel. Aucun paiement en ligne n'est configuré.
- Créer un environnement de recette séparé. Les comptes existants reçoivent 14 jours calendaires d'essai à la migration.
- Copier `.env.production.example` vers un fichier de secrets non versionné et remplacer TOUS les exemples. Générer une clé Django aléatoire (au moins 50 caractères) et un mot de passe PostgreSQL fort. Ne pas utiliser les identifiants locaux.
- Déployer `compose.prod.yaml` comme fichier Compose autonome dans Coolify. Seul frontend:80 doit être accessible au proxy HTTPS ; ne publier ni backend, ni PostgreSQL, ni Redis. Configurer la redirection HTTP vers HTTPS au proxy. Le frontend transmet un schéma HTTPS fixe : cette configuration suppose impérativement un proxy TLS de confiance.
- Configurer ALLOWED_HOSTS avec le domaine réel et localhost, 127.0.0.1, backend pour les contrôles internes ; CSRF_TRUSTED_ORIGINS avec l'origine HTTPS réelle.
- Restreindre /administration/ au VPN ou aux adresses IP d'administration sur le proxy. Pas de MFA intégré ; utiliser un profil navigateur distinct du compte éleveur, avec mot de passe fort. L'administration n'est pas destinée aux clients.

## Démarrage et contrôles
```sh
docker compose --env-file .env.production -f compose.prod.yaml up -d --build
docker compose --env-file .env.production -f compose.prod.yaml ps
docker compose --env-file .env.production -f compose.prod.yaml exec backend python manage.py check --deploy
docker compose --env-file .env.production -f compose.prod.yaml exec backend python manage.py createsuperuser
docker compose --env-file .env.production -f compose.prod.yaml logs --tail 100 backup
```
Ouvrir https://DOMAINE/administration/ pour gérer les abonnements. Choisir mensuel/annuel, date de fin incluse, et retirer la suspension si nécessaire. Le changement est journalisé par Django admin. Une activation ne signifie pas qu'un paiement a été vérifié automatiquement. La racine / présente la vitrine publique ; /app ouvre le logiciel et /app?inscription=1 ouvre l’inscription. /vitrine.html redirige vers /. Les photographies illustratives sont servies par Wikimedia Commons, avec crédits et licences dans le footer. Pour une production indépendante de ce CDN, héberger les images localement avant lancement.

## Sauvegardes et restauration
Le service backup crée un dump PostgreSQL au démarrage puis toutes les 24 h, avec contrôle de lisibilité de l'archive, rétention locale d'environ 15 jours et nouvelle tentative en cas d'échec. Les dumps contiennent les données et les logos : les traiter comme confidentiels. Copier régulièrement les archives chiffrées vers un stockage hors VPS ; le volume local ne protège pas de la perte du serveur. Configurer une surveillance des sauvegardes.
Pour lister : `docker compose --env-file .env.production -f compose.prod.yaml exec backup ls -lh /backups`.
Copier un fichier précisément identifié avec `docker compose ... cp backup:/backups/NOM.dump ./NOM.dump`.
Tester la restauration dans une base PostgreSQL isolée et vide, avec `pg_restore --exit-on-error --no-owner --no-acl -d BASE_RECETTE NOM.dump`. Ne jamais restaurer directement sur une production active. La vérification pg_restore --list ne remplace pas un test de restauration.

## PWA
La version compilée contient un manifest, des icônes 192/512 et un service worker. Tester l'installation sur Android, iPhone et PC sur HTTPS. Le cache ne contient pas les réponses API ni les données privées. L'écran hors connexion est informatif ; il n'existe pas de synchronisation hors ligne. Le service worker est également enregistré en développement sur localhost/127.0.0.1 uniquement en contexte sécurisé pour tester l’installation. Les boutons de la vitrine, du profil et du login ouvrent une fenêtre commune : confirmation native si beforeinstallprompt est disponible, sinon guide adapté à Android, iOS ou PC/Mac. Le navigateur reste responsable de l’installation ; aucun APK ou fichier iOS natif n’est distribué. Tester sur des appareils réels via HTTPS avant commercialisation.

## Recette finale
Vérifier authentification et séparation entre deux exploitations, protection des écritures après expiration, renouvellement, administration non accessible aux clients, affichage mobile, documents et impression, installation PWA, HTTPS et sauvegarde/restauration réelle. Vérifier les avertissements de check --deploy avant ouverture au public. Le limiteur de connexion éleveur et administration utilise Redis ; derrière le proxy, la limite IP est partagée (pas de confiance accordée aux en-têtes IP du client). Adapter le rate limiting au proxy avant une montée en charge. Prévoir conditions d'utilisation, confidentialité, assistance, tarifs et processus de paiement avant encaissement commercial.

### Superadmin et dépôts
Interface principale /superadmin ; /administration/ redirige vers elle côté frontend. Les anciennes sous-routes Django restent disponibles en secours technique et doivent rester restreintes. Restreindre également /superadmin et les API privées /api/v1/platform/ au proxy/VPN (laisser /api/v1/platform/plans/ public). Les tarifs mensuel et annuel sont modifiables ; prix vide = sur demande. Le support public est le numéro +223 74980744 et hamaatraore@gmail.com. Le bouton payer ouvre des instructions et une conversation WhatsApp, sans traiter de transaction. L’administrateur crée le compte, vérifie le dépôt auprès du prestataire, enregistre montant/mode/référence et active l'accès dans une transaction. L'activation gratuite est distincte. Les montants réels peuvent différer du prix affiché sur accord ; la date d'accès est proposée puis confirmée manuellement. Le total des dépôts concerne uniquement ceux saisis dans ce registre. Utiliser un canal sécurisé pour remettre le mot de passe initial et éviter de l'envoyer en clair. Aucun tarif ni compte de paiement n’est supposé. Photos du couvoir via Wikimedia Commons avec crédits. Pas de MFA intégré.

### Entrée commerciale
La connexion client renvoie les nouveaux visiteurs vers les formules de la vitrine. L’inscription publique est exclusivement un essai de 14 jours ; le serveur fixe la formule et l’échéance indépendamment du contenu transmis. Le Superadmin garde seul la capacité d’activer ou de renouveler le PRO. Les comptes administratifs créés depuis le Superadmin conservent leur comportement existant (essai initial), et peuvent être activés par le Superadmin.
