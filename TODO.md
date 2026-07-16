- [ ] Lire service_market/render.yaml pour identifier la commande de seed actuelle
- [ ] Lire/identifier la commande de seed demo (seed_demo_data.py) et comment elle peuple Users/Services/Ateliers/Réservations
- [ ] Proposer une modification à render.yaml pour exécuter un seed partiel (sans réservations)
- [ ] Implémenter un nouveau management command (ex: seed_demo_core.py) qui seed uniquement Utilisateurs (clients+prestataires), Services, Ateliers, Catégories (optionnel) en excluant Réservations
- [ ] Mettre à jour render.yaml pour appeler la nouvelle commande au lieu de seed_demo_data (ou en plus)
- [ ] Vérifier que la commande ne wipe pas les réservations si non demandé (paramètre --wipe)
- [x] Exécuter/valider le chargement : ajout seed_demo_core (compile ok) ; pas d’exécution complète DB possible ici

