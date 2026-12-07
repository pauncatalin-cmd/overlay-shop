# KIP Overlay Studio

Studio-ul public stă pe GitHub Pages. Pagina `/admin/` și rutele `/api/` au nevoie de un proiect Vercel.

## Pagina /admin/

Deschide `/admin/` pe domeniul proiectului Vercel și scrie parola în câmpul „Parolă”. Nu există un alt URL de autentificare: parola este `ADMIN_PASSWORD`, verificată de funcțiile serverless la listă și la semnarea linkului curat.

Variabile de mediu, doar pe nume. Nu le pune în git.

- `OVERLAY_SIGNING_SECRET` — obligatoriu. Secretul HMAC, minim 16 caractere. Semnează linkul curat de Browser Source.
- `ADMIN_PASSWORD` — obligatoriu. Parola paginii `/admin/`, minim 8 caractere.
- `OVERLAY_PUBLIC_ORIGIN` — opțional. Originea publică, fără slash la final. Dacă lipsește, linkul semnat folosește originea cererii.
- `UPSTASH_REDIS_REST_URL` și `UPSTASH_REDIS_REST_TOKEN` — opționale. Le completează integrarea Upstash Redis. Fără ele, lista de comenzi nu pornește. Caseta „Lipește linkul clientului” folosește doar semnarea și merge și fără Upstash.

Proiect Vercel nou, din rădăcina acestui repo:

- Framework Preset: **Other**
- Root Directory: `.`
- Build Command: gol (nu există build)
- Output Directory: gol, sau `.` dacă dashboard-ul cere o valoare. Nu `public` și nu `dist`: fișierele statice, inclusiv `admin/index.html`, sunt în rădăcina repo-ului.
- Install Command: implicit. `package.json` nu are dependențe de producție.

`vercel.json` include în funcții fișierele de care au nevoie `api/studio.js` și `api/orders.js`.
