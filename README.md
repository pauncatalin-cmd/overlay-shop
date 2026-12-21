# KIP Overlay Studio

Studio-ul public stă pe GitHub Pages. Pagina `/admin/` și rutele `/api/` au nevoie de un proiect Vercel.

Preview-ul public (`v2/overlay.html`) desenează overlay-ul pe canvas, cu WATERMARK și PREVIEW în pixeli. Renderer-ul curat stă în `_overlay/` și este trimis doar de `/api/studio?route=overlay`, după verificarea linkului semnat. Fișierele din `lib/` și `_overlay/` nu trebuie să fie publice.

## Pagina /admin/

Deschide `/admin/` pe domeniul proiectului Vercel și scrie parola în câmpul „Parolă”. Nu există un alt URL de autentificare: parola este `ADMIN_PASSWORD`, verificată de funcțiile serverless la listă și la semnarea linkului curat.

Fiecare generare dă un link unic (`v=3` + `id`). Linkurile vechi `v=2`, deja trimise clienților, rămân valide până le revoci. Revocarea se face din `/admin/`, cu butonul de pe link sau cu caseta „Revocă un link deja trimis”.

Variabile de mediu, doar pe nume. Nu le pune în git.

- `OVERLAY_SIGNING_SECRET` — obligatoriu. Secretul HMAC, minim 16 caractere. Semnează linkul curat de Browser Source.
- `ADMIN_PASSWORD` — obligatoriu. Parola paginii `/admin/`, minim 8 caractere.
- `OVERLAY_PUBLIC_ORIGIN` — opțional. Originea publică, fără slash la final. Dacă lipsește, linkul semnat folosește originea cererii.
- `UPSTASH_REDIS_REST_URL` și `UPSTASH_REDIS_REST_TOKEN` — opționale pentru listă. Revocarea din admin le folosește ca să țină minte linkurile oprite. Fără Redis, lista de comenzi nu pornește, dar semnarea merge. Caseta „Lipește linkul clientului” folosește doar semnarea și merge și fără Upstash.
- `OVERLAY_REVOKED_IDS` — opțional. Id-uri revocate, separate prin virgulă. Folosește-l dacă nu ai Redis. Pentru un link vechi `v=2`, id-ul de revocare este `v2:` plus parametrul `s`.

Proiect Vercel nou, din rădăcina acestui repo:

- Framework Preset: **Other**
- Root Directory: `.`
- Build Command: gol (nu există build)
- Output Directory: gol, sau `.` dacă dashboard-ul cere o valoare. Nu `public` și nu `dist`: fișierele statice, inclusiv `admin/index.html`, sunt în rădăcina repo-ului.
- Install Command: implicit. `package.json` nu are dependențe de producție.

`vercel.json` include în funcții fișierele de care au nevoie `api/studio.js` și `api/orders.js`. `middleware.js` oprește descărcarea publică din `/lib/` și `/_overlay/`.

Pe GitHub Pages, `_config.yml` scoate `lib/` și `api/` din site-ul public. `_overlay/` începe cu `_`, deci Jekyll nu îl publică.
