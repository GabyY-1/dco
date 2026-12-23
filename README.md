# DCO

Site officiel de **Dualypse Competition Organisation**, une organisation dédiée à la compétition gaming et à sa communauté.

🌐 **Site web :** https://gabyy-1.github.io/dco-web/

## Présentation

Le site présente DCO, ses activités et les jeux concernés. Il est disponible en français et en anglais.

## Technologies

- **HTML5** pour la structure des pages
- **CSS3** pour le design et les animations
- **JavaScript** pour les interactions
- **GitHub Pages** pour l'hébergement

Le site est statique : aucune installation de dépendances ni compilation n'est nécessaire.

## Structure du projet

```text
.
├── .github/
│   └── workflows/
│       └── pages.yml
├── assets/
│   ├── images et logos
│   └── icônes
├── en/
│   └── index.html
├── src/
│   └── main.js
├── index.html
├── styles.css
├── robots.txt
├── sitemap.xml
└── README.md
```

## Développement local

Tu peux ouvrir directement `index.html` dans un navigateur pour consulter le site.

Pour travailler avec un serveur local, utilise par exemple l'extension **Live Server** de Visual Studio Code, puis ouvre `index.html`.

## Déploiement

Le site est publié avec **GitHub Pages**.

Le workflow situé dans `.github/workflows/pages.yml` déploie automatiquement le contenu du dépôt à chaque mise à jour de la branche `main`.

Aucune commande de build n'est requise.

## Contribution

Les modifications du site se font directement dans les fichiers HTML, CSS, JavaScript et les ressources du dossier `assets/`.
