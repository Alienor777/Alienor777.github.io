# Modèle de site client — créer un site en 15 minutes

Ce dossier contient un modèle de site vitrine statique d'une page (`index.html`), sans serveur, sans base de données et sans dépendance externe. Toutes les données du client se trouvent dans un unique bloc JSON `<script id="site-data" type="application/json">` en haut de `index.html`.

## Étapes pour créer un site client (environ 15 minutes)

### 1. Dupliquer le modèle (2 min)
1. Copiez ce dossier vers un nouveau dossier au nom du client (exemple : `boulangerie-dupont/`).
2. Créez un sous-dossier `photos/` à l'intérieur si le client vous a envoyé des photos.

### 2. Préparer les photos du client (3 min)
1. Redimensionnez les 3 à 5 photos fournies par le client (largeur recommandée : `1200 px`, format WebP ou JPEG, poids idéal < 250 Ko par image pour rester largement sous 2 Mo au total).
2. Placez-les dans `photos/` avec des noms simples en minuscules sans accents (ex. `photos/realisation-1.jpg`, `photos/realisation-2.jpg`, `photos/realisation-3.jpg`).

### 3. Remplacer le bloc JSON en haut de `index.html` (6 min)
Ouvrez `index.html` et modifiez le contenu de `<script id="site-data" type="application/json">` :

- **`estDemonstration`** : passez la valeur à `false` pour masquer le bandeau jaune de démonstration.
- **`couleurAccent`** et **`couleurAccentFoncee`** : adaptez éventuellement la couleur principale au métier du client (ex. `#0f5c8c` plomberie, `#92400e` boulangerie, `#166534` paysagiste, `#991b1b` restaurant).
- **`entreprise`** :
  - `nom` : nom commercial du client
  - `sousTitre` : titre principal affiché dans le `<h1>` et `<title>` (ex. `"Boulangerie Dupont — Lyon 6e"`)
  - `metier`, `ville`, `accroche`, `disponibilite`
  - `telephoneAffichage` : format lisible (ex. `"04 72 00 00 00"`)
  - `telephoneHref` : chiffres sans espaces (ex. `"+33472000000"` ou `"0472000000"`)
  - `adresse` : adresse postale complète
  - `planUrl` : lien texte direct vers OpenStreetMap ou Google Maps (pas d'iframe)
- **`services`** : remplacez par 3 à 6 services `{ "titre": "...", "description": "..." }`.
- **`horaires`** : mettez à jour les horaires jour par jour.
- **`zone`** : adaptez `resume` et la liste `communes`.
- **`photos`** : renseignez `"src": "photos/realisation-1.jpg"`, `"alt"` et `"legende"` pour chaque photo. Si `src` reste vide, un dégradé CSS s'affiche automatiquement.
- **`avis`** : remplacez par de vrais avis clients (ou videz le tableau `[]` et masquez la section si le client n'en fournit pas), et mettez `"mention": ""` et `"avisSectionNote": ""`.
- **`piedDePage`** : mettez les mentions légales du client (raison sociale, ville, SIRET si souhaité).

> **Astuce SEO (optionnelle, 1 min) :** mettez aussi à jour la balise `<title>` et `<meta name="description">` juste au-dessus du bloc JSON pour que les moteurs de recherche lisent directement le bon titre sans exécuter JavaScript.

### 4. Vérifier et mettre en ligne (4 min)
1. Ouvrez `index.html` dans un navigateur (sur ordinateur puis en vue mobile 375 px).
2. Vérifiez que :
   - le bandeau de démonstration a bien disparu ;
   - le bouton **Appeler** ouvre le bon numéro (`tel:`) ;
   - les 3 photos s'affichent nettement et le dossier total pèse moins de 2 Mo ;
   - le lien vers la carte fonctionne ;
   - aucune faute de syntaxe JSON n'empêche le chargement (vérifiez la console du navigateur).
3. Publiez le dossier sur l'hébergement statique et reliez le nom de domaine du client.
