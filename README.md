# LIN Music Web

LIN is a music-player web application built with React, TypeScript, and Vite.

## Project structure

The application source is in the [`lin/`](./lin/) directory. It includes the React frontend, playback and library modules, serverless API endpoints, static assets, and the Vercel configuration.

## Run locally

Make sure Node.js and npm are installed.

```bash
cd lin
npm ci
npm run dev
```

To create a production build:

```bash
npm run build
```

The generated production files are written to `lin/dist/`.

## Optional Google sign-in configuration

The app supports an optional Google OAuth web client ID. Create a local environment file at `lin/.env.local` and set:

```env
VITE_GOOGLE_CLIENT_ID=your_google_oauth_web_client_id
```

The app can also let a user enter and save a client ID through its sign-in flow. Do not commit real credentials or secret environment files to GitHub.

## Deploy to Vercel

Import this GitHub repository into Vercel and use these settings:

- **Root Directory:** `lin`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Install Command:** `npm install` (or leave Vercel's detected default)

The Vercel configuration is already included at `lin/vercel.json`.

## Main technologies

- React 18
- TypeScript
- Vite
- Zustand
- IndexedDB (`idb`)
