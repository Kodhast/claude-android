---
name: db-access
description: "Läsa och i undantagsfall rätta en apps Firestore-databas från en Claude-session med kodhast-db (Kodhast/db) och appens db.config.json, och återställa veckobackupen. Ladda när användaren frågar om faktisk data, vill se vad som ligger i databasen, felsöka eller rätta en post, kontrollera en flytt eller import, eller nämner FIREBASE_SERVICE_ACCOUNT. Trigger-ord: databasen, vad finns i, hur många, visa data, rätta posten, kom flytten fram, Firestore-data, query, stats, export, import, compare, kodhast-db, tools/db, veckobackup, återställ, service account."
---

# Databasåtkomst från sessionen (kodhast-db)

Firestore nås med `kodhast-db` ur [Kodhast/db](https://github.com/Kodhast/db) (firebase-admin). Verktyget läser
appens `db.config.json` – projekt, namngiven databas, rot och samlingar, den enda listan – i arbetskatalogen eller
via `--config`. Var katalogen ligger, hur den installeras och vad datan är står i repots `android-projekt` →
**Databasen**.

**Frågor om data går till agenten `android:db-inspektor`**, så stannar dokumentinnehållet i agenten och bara svaret
når huvudsessionen. Huvudsessionen kör själv bara det agenten inte får: skrivningar, export och återställning.

> ReseApoteket och Dagboken har ännu sina egna `tools/db/*.mjs` och följer sin egen `db-access` tills de gått över
> till biblioteket.

## Förutsättningar

- Miljövariabeln i `credentialsEnv` (standard **`FIREBASE_SERVICE_ACCOUNT`**, ett tjänstekonto med rollen Cloud
  Datastore Viewer) i Claude-miljöns inställningar, rå JSON eller base64. Kontrollera bara **om** den finns –
  skriv aldrig ut värdet:
  `[ -n "$FIREBASE_SERVICE_ACCOUNT" ] && echo satt || echo saknas`.
  Verktyget stoppar en nyckel för ett annat projekt än `projectId`.
- Skrivningar tar `<namn>_RW` (Cloud Datastore User) om den finns – den ska bara ligga i miljön när användaren
  uttryckligen bett om en rättning.
- Nätverk till `firestore.googleapis.com`, `oauth2.googleapis.com` och `registry.npmjs.org`.
- `node_modules` i verktygskatalogen: repots installationsrad i **Databasen**, annars `npm ci`.

**Saknas nyckeln:** säg att användaren lägger in den under miljöns inställningar (miljömenyn i sessionens
titelrad → Edit → miljövariabler) och startar en ny session. **Be aldrig om nyckeln i chatten.**

## Läsande kommandon

Körs i katalogen med `db.config.json`:

```bash
npx kodhast-db stats                                  # per användare: schemaVersion och antal per samling, inget innehåll
npx kodhast-db query users                            # användarna (uid) nyckeln ser
npx kodhast-db query <samling> --fields a,b --limit 20
npx kodhast-db query <samling> --where fält=värde --json
npx kodhast-db get <samling>/<id>                     # relativt användaren; full sökväg går också
npx kodhast-db compare --a före.json --b efter.json   # två exporter: sökvägar och fältnamn som skiljer, aldrig värden
```

Finns bara en användare väljs den automatiskt, annars `--user <uid>`. `--where` kan anges flera gånger (likhet);
`true`, `false`, `null` och tal tolkas som sådana, text inom citattecken förblir text. Alla kommandon har `--help`.
Okända samlingar vägras.

## Skrivande kommandon (uttrycklig begäran och bekräftelse)

```bash
npx kodhast-db export --out backup.json               # persondata
npx kodhast-db import --in fil.json --dry-run         # alltid först, visa sammanfattningen
npx kodhast-db import --in fil.json                   # skriv
npx kodhast-db import --in fil.json --replace         # exakt återställning: tar bort det som inte finns i filen
npx kodhast-db import --in ändringar.json --update    # bara fälten i en ändringsfil, i dokument som finns
```

- `import` kontrollerar hela filen först och vägrar användare med nyare `schemaVersion` än `db.config.json`.
  Dokumenten skrivs som de är (befintliga med samma sökväg ersätts helt). Kör när appen inte används.
- **Rätta en post:** exportera, ta ut dokumentet, ändra bara fältet i en ändringsfil (`updates`), `--update
  --dry-run`, visa, skriv efter bekräftelse, `stats`/`get` efteråt. Radera filerna.
- Aldrig ad hoc-skrivningar med egna skript, `node -e` eller konsolen.

## Integritet

- Visa bara de fält och dokument frågan gäller – sammanfatta hellre än att lista, inga fulla dumpar i chatten.
- Exportfiler och utdrag bara i verktygskatalogen, där `*.json` är git-ignorerat; aldrig i repot, aldrig i
  projektets delade filer. Radera dem när de inte behövs.
- Verktygets fel och utskrifter nämner sökvägar, fältnamn och antal – aldrig värden. Gör likadant i svaret.

## Återställa veckobackupen

1. Ladda ner artifacten från senaste körningen av repots `backup.yml` (Actions).
2. I verktygskatalogen: `gpg --decrypt <fil>.json.gpg > backup.json` – användaren kör steget med lösenfrasen ur
   sin lösenordshanterare; be aldrig om den i chatten. gpg fäller en manipulerad eller trasig fil.
3. `import --in backup.json --replace --dry-run`, visa vad som skrivs och tas bort, kör utan `--dry-run` efter
   bekräftelse. Utan `--replace` ligger dokument som kommit till efter backupen kvar.
4. Radera `backup.json` och den krypterade filen.
