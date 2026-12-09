# CiviAI - web application

CiviAI is a civic complaint reporting and resolution system. Citizens report problems such as potholes, garbage, broken streetlights or water leakage with a photo and a GPS position. An AI server suggests the category of the photo. Administrators assign the complaints to departments and follow them until they are resolved.

Live version: https://civiai-next.vercel.app

## Technology

- Next.js 16.2.9 (pages router), React 19.2.4
- Supabase: authentication, PostgreSQL database and a public storage bucket named `complaint-images`
- Leaflet and react-leaflet with OpenStreetMap tiles
- A separate Flask AI server (folder `civiai-ai`) that runs four YOLO11 models

## Folder structure

- `src/pages/auth` - login, sign up, forgot and reset password
- `src/pages/citizen` - dashboard, submit complaint, map
- `src/pages/admin` - dashboard, complaint detail, map
- `src/pages/index.js` - landing page with the AI demo
- `src/components` - shared components (map, detection overlay, theme toggle)
- `src/lib` - Supabase client, constants, image helpers, vote helper

## Environment variables

Create a file `.env.local` in this folder (it is ignored by Git and must never be committed):

```
NEXT_PUBLIC_SUPABASE_URL=<your Supabase project URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your Supabase anon key>
NEXT_PUBLIC_AI_URL=http://localhost:5000
```

`NEXT_PUBLIC_AI_URL` is the address of the AI server. If it is not set, `http://localhost:5000` is used.

## Run for development

```
npm install
npm run dev
```

Open http://localhost:3000. For production, `npm run build` and `npm start`.

## Database

The database has six tables: `users`, `complaints`, `complaint_votes`, `categories`, `statuses` and `departments`.
The functions `find_nearby_complaints` and `get_public_stats` and the trigger `trg_vote_stats` (on `complaint_votes`, function `update_vote_stats`) are used by the application. The trigger keeps `vote_count` and `priority` of a complaint up to date.