# DCO

Site officiel de **Dualypse Competition Organisation**.

## Stack

- HTML pour les pages
- CSS pour le design
- TypeScript pour la logique du site
- Vite pour le serveur de développement et la compilation
- Vercel pour l'hébergement

## Développement

Prérequis : Node.js 20.19+ ou 22.12+.

```bash
npm install
npm run dev
```

Le serveur de développement Vite affiche l'adresse locale à ouvrir dans le navigateur.

## Vérification et compilation

```bash
npm run build
npm run preview
```

La commande de build vérifie les types TypeScript puis génère le site optimisé dans `dist/`.

## Structure

```
.
├── assets/
├── en/
│   └── index.html
├── src/
│   └── main.ts
├── index.html
├── styles.css
├── package.json
├── tsconfig.json
├── vite.config.ts
├── robots.txt
└── sitemap.xml
```

## Déploiement

Le dépôt est relié à Vercel. La commande de build est `npm run build` et le dossier de sortie est `dist`. Les changements poussés sur `main` déclenchent le déploiement automatique.

## Authentification et administration

L'authentification Discord et le tableau de bord administrateur ne sont pas encore activés. L'identifiant Discord de l'administrateur devra être configuré dans une variable d'environnement serveur Vercel, puis vérifié côté serveur. Il ne doit pas être intégré au code envoyé au navigateur.
