# Greenely

Prix spot et consommation de votre compte Greenely (Suède).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Greenely** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration**, saisissez l'**e-mail** et le **mot de passe** de votre compte Greenely, puis cliquez sur **Tester la connexion**. En option : l'intervalle de rafraîchissement (15 minutes par défaut) et deux seuils de prix en SEK/kWh pour les déclencheurs de scène (0 désactive un déclencheur).

Greenely n'a pas d'API publique : l'intégration utilise celle de l'application mobile Greenely, qui peut changer sans préavis. Votre mot de passe reste dans Gladys et n'est envoyé qu'à Greenely.

## Utilisation

Lancez une **découverte** : chaque logement de votre compte apparaît comme un appareil avec quatre capteurs : prix spot, prix spot de l'heure suivante (SEK/kWh, sans unité car Gladys n'a pas d'unité couronne), consommation du jour et consommation de la dernière heure (kWh). Ajoutez-les à vos tableaux de bord.

## Scènes et tableaux de bord

- **Déclencheurs** : _Prix bas_ et _Prix élevé_ partent une fois quand le prix spot franchit le seuil correspondant (variables : prix, seuil).
- **Action** : _Rafraîchir les données Greenely_ lit les valeurs tout de suite et renvoie le prix spot et la consommation du jour.
- **Widget** : _Greenely_ montre le prix spot et la consommation en direct, le niveau de prix et un bouton de rafraîchissement.

## Aide

Une question, un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-greenely/issues).
