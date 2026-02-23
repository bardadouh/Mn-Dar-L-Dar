# Mn Dar L Dar

Mini application web (MVP) pour l'echange d'energie solaire de pair a pair entre voisins.

## Objectif
Permettre a des foyers equipes en panneaux solaires de:
- publier leur surplus (kWh)
- acheter l'energie disponible chez les voisins
- executer des transactions locales au meilleur prix

## Fonctionnalites de la V1
- Ajout de foyers (nom, quartier, production, consommation)
- Publication d'offres de surplus (kWh + prix)
- Achat intelligent (matching automatique selon prix max)
- Historique des transactions
- KPI: kWh echanges, valeur totale, prix moyen, CO2 evite (estimation)
- Sauvegarde locale dans `localStorage`

## Lancer le projet
Aucune installation necessaire.
1. Ouvrir `index.html` dans un navigateur.
2. Utiliser les formulaires pour simuler le micro-marche.

## Pourquoi ce projet est aligne avec Orange + Maroc
- Digitalisation citoyenne: plateforme locale simple et transparente
- Energie renouvelable: valorise le surplus solaire domestique
- Potentiel infra Orange: extension naturelle vers API securisee, cloud local, et traitement quasi temps reel via 5G

## Prochaine etape conseillee (V2)
- Backend API (Node.js + PostgreSQL)
- Authentification forte (OTP/SIM/eID)
- Ledger de transactions signees
- Role administrateur (moderation, plafond tarifaire, audit)
- Integration paiement/wallet
- Tableau de bord municipal / quartier

## Note
Ce MVP est une preuve de concept technique. Une mise en production reelle doit respecter le cadre reglementaire energetique local.
