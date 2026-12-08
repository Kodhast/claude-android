---
name: firestore-data-layer
description: "Datalagret i Firestore för Mats appar, byggt på det delade biblioteket Kodhast/db – namngiven databas per app, EntityCollection och DocCodec, offline först, spärren och listgränsen, schemaVersion, rules och kontraktstesterna. Ladda vid datalager, repository, codec, ny samling eller nytt fält, firestore.rules, offline/synk och flytt till Firestore. Trigger-ord: Firestore, databas, samling, dokument, codec, DocCodec, EntityCollection, FirestoreCollections, offline, synk, CallBrake, spärr, ListLimit, schemaVersion, firestore.rules, FakeCollections, CollectionContract, Kodhast/db."
---

# Datalagret i Firestore (Kodhast/db)

**Kärnregel:** appen har ingen egen Firestore-kod för samlingar. All åtkomst går genom det delade
biblioteket [Kodhast/db](https://github.com/Kodhast/db) (`se.kodhast.db:db-core`, `db-firestore`, `db-testing`;
webben `@kodhast/db/web`). Appens repo har bara det som är appens eget: modeller och codecs, samlingstabellen,
`SchemaPolicy`, `firestore.rules`, `db.config.json` och sin DI-modul. Repots namn, samlingar och avvikelser står i
repots `android-projekt` → **Databasen** (enda källan per repo); där de krockar gäller repot.

> **Repon på en egen kopia.** ReseApoteket och Dagboken har ännu var sitt eget `data/firestore` och `tools/db` och
> följer sin egen `firestore-data-layer` tills de gått över till biblioteket i egna issues. Bygg aldrig en ny kopia –
> saknas något i biblioteket, lägg det där (nedan, **Ändra biblioteket**).

## Databasen

- **En namngiven databas per app** i det delade projektet `dagboken-711d2` (visningsnamn Kodhäst), plats
  `europe-west1` (beslut i fonder#341, gäller nya appar också). `FirestoreInstance.forDatabase(io, "<databas>")`; aldrig
  `(default)` i en ny app. Reglerna deployas bara för appens databas (`firebase deploy --only firestore:<databas>`), så
  att en app aldrig skriver över en annans regler.
- Allt ligger under ett dokument per användare, `<rot>/{uid}` (`DbPaths(root)`, standard `users`). Användardokumentet
  bär `schemaVersion` (och `createdAt`); samlingarna ligger direkt under det eller som undersamlingar.
- Samma rot och samlingar står i appens `db.config.json` (verktygen, skill `android:db-access`); ett test i repot håller
  samlingstabellen och `db.config.json` lika.

## Lager

```
ViewModel
  → XRepository (interface, data/repository)         domänfrågor, ingen Firestore-typ
    → EntityCollection<X>  (db-core)                  från CollectionSource.userCollection(paths, codec, namn)
      → FirestoreCollection<X> (db-firestore)         enda Firestore-koden, i biblioteket
        → FirestoreInstance.forDatabase → FirebaseFirestore (persistent cache)
```

- **Codecs** (`DocCodec<T>`, `ValueCodec<T>`) ligger i `:core` utan Android- eller Firebase-beroenden och byggs bara
  med bibliotekets fälthjälpare (`string`, `longOrNull`, `localDate`, `docs`, `nested` …). Toleranta: saknat fält eller
  `null` → modellens default; okänt enumvärde (`WireEnum`) → default eller bevarat råvärde enligt repot; **okända fält
  bevaras** (merge-skrivning). Listor skrivs alltid hela ur modellen, så ett nytt fält i ett listelement kräver höjd
  `schemaVersion`. `Timestamp` ↔ `Instant` sköts av biblioteket; `:core` ser aldrig Firebase-typer.
- **Repositories** är tunna fasader: interface + implementation som delegerar till `EntityCollection`. Ingen
  `FirebaseFirestore`, ingen egen felmappning, ingen egen parsning av en `Map`.
- **DI:** appens `FirestoreModule` ger `FirestoreInstance`, **en** `CallBrake`, `FirestoreSyncStatus`,
  `CollectionSource` (`FirestoreCollections(...)`), `UserVersionSource` och `UserDirectory`. Instrumenttesterna byter
  modulen mot `FakeCollections` och når aldrig en riktig databas.

## `EntityCollection<T>` i korthet

| Medlem | Beteende |
|---|---|
| `observe()`, `observe(id)` | flöde ur cachen, följer inloggad användare (utloggad: inget emitteras); `Sortable` sorteras på `sortOrder` |
| `observeBetween`, `observeDates` | intervall på ett toppfält (inget sammansatt index) |
| `observeHistory` | äldre dagar ur cachen, hämtade från servern högst en gång per vecka – i stället för en lyssnare på hela historiken |
| `cached()`, `cached(id)`, `cachedBetween` | läsning inför en skrivning, offline först; saknas dokumentet i cachen offline blir det `Offline`, inte `null` |
| `confirmed…` | bekräftat av servern, aldrig cachen; offline `Offline` – för beslut som inte får fattas på en ofullständig cache |
| `upsert` | `set(merge)` med codecens fält; okända fält bevaras, `null` tömmer, `updatedAt` sätts |
| `update`, `updateAll`, `updateChanged` | bara angivna toppfält; skapar aldrig ett raderat dokument igen |
| `merge(item, fields)` + `changedFields` | djup merge av bara ändrade vägar – formulär och inställningsdokument |
| `batch(upserts, deletes, merges)` | bitar om 500, atomärt inom en bit, fungerar offline |
| `createIfAbsent`, `deleteIf`, `updateIf`, `move` | villkorade skrivningar i en transaktion mot servern – **kräver nät** |
| `awaitWrites()` | väntar tills egna skrivningar nått servern |
| `newId()` | slumpat id på klienten; numeriska id:n med `SafeIds.newLongId` (under 2^53, så att JavaScript läser exakt) |

## Offline och samtidighet

- Skrivningar läggs i cachen och `Result` är klart direkt; sena fel kommer i `SyncStatus.lastWriteError`, som står
  kvar tills UI:t visat det och kvitterat (`clearWriteError()`).
- **Firestores transaktioner kräver nät.** Det som i Room var `@Transaction` blir en `batch` (helt eller inte alls,
  också offline) plus ett lås i appen (`Mutex` eller bibliotekets `LatestWins.runExclusive`) runt läs–ändra–skriv.
  Antagandet en enhet åt gången står i repots ADR; två telefoner kan ge sista-skrivningen-vinner.
- Standardvärden visas aldrig som om de vore lagrade: ett dokument som inte finns i cachen medan servern inte nås är
  `Offline`, inte "tomt".

## Schemaversion och skrivskydd

`SchemaPolicy(currentVersion, migrate)` per app. Höjs vid betydelseändring (omdöpt fält, ändrad enhet, nytt
enumvärde som en äldre app inte förstår), inte för ett nytt valfritt fält. Nyare data än appen: läs, men skriv
ingenting (`DataError.UpdateRequired`, appen visar uppdateringsskärmen). Okänd version: skrivningen väntar upp till 5 s
och vägras sedan. Användardokumentet skapas på servern med `UserDirectory.createIfMissing` vid inloggning.

## Spärren och listgränsen

- **`CallBrake`** (en instans per app) räknar läsningar från servern och skrivningar; över gränsen (standard
  2 000/min, 50 000/dygn; appen får höja med motivering i `FirestoreModule`) stängs lyssnarna och anropen ger
  `TooManyCalls`. Appen visar en banderoll med "Försök igen" (`reset()`). Import och flytt använder en egen instans
  med `Limits.BULK` så att de aldrig löser ut appens spärr.
- **`ListLimit`** (biblioteket 0.2.0): varje listfråga har `limit(10 000)`, och rules nekar listfrågor utan gräns eller
  med högre (`request.query.limit <= 10000`). Ett svar som når gränsen sätter `reached` (samling och antal, aldrig
  värden) – appen visar en varning i stället för att tyst visa för lite.

## Fel

`DataError` (`Offline`, `PermissionDenied`, `Cancelled`, `UpdateRequired`, `NotSignedIn`, `NotFound`, `TooManyCalls`,
`Unknown` …) mappas en gång i biblioteket. UI visar text via appens `toMessage()`; repositories fångar inte
Firestore-undantag själva.

## Inloggning och utloggning

Inloggning krävs (skill `android:firebase-auth`, grinden). `UserScope` (appens `UserSession`) ger uid och
`schemaVersion`. Utloggning avslutar instansen och tömmer cachen (`LocalCacheCleaner`), men aldrig med osynkade
skrivningar kvar – då behålls cachen och användaren får veta varför.

## Export, import och flytt

- Appens export läser dokumenten **rått** (`RawDocuments`, aldrig via codecs – okända fält ska med) i samma format som
  `kodhast-db export`, och importen skriver med `RawDocumentWriter` i batchar.
- En flytt från Room: exportfil först, skriv råa dokument, läs tillbaka från servern och räkna per samling, markör
  sist (`users/{uid}.<markör>`); kan köras om utan dubbletter (dokument-id = gamla id:t). Gör den enkel – Dagbokens
  stora flyttskärm togs bort igen.

## Security rules

- Allt under `<rot>/{uid}` kräver `request.auth.uid == uid`; ingen `collectionGroup`, ingen listning av roten.
- Uttryckliga `match /<samling>/{id}` – aldrig `{document=**}`, som i `rules_version = '2'` också matchar
  användardokumentet. En samling som inte står i rules nekas.
- En `valid…`-funktion per samling med codecens fält, typer, intervall och enum-listor, i mönstret "kontrollera bara
  fält som skrivs" så att ett redan lagrat fel inte låser dokumentet; okända fält tillåts. Storlek: text med tak,
  listor med tak, antal fält.
- `schemaVersion` kan bara höjas, aldrig sänkas, och högst till appens version.
- Rules räknar högst 1 000 uttryck per skrivning – listor av objekt kontrolleras billigt (se Dagbokens rules för
  mönstren) och värsta-fall-dokument prövas mot emulatorn.
- Varje rules-ändring granskas med `android:firebase-security-rules-auditor`; fynden blir rules-tester. Deploy bara
  från Actions (repots `rules.yml`), aldrig från en PR.

## Tester (regel 2)

| Test | Var |
|---|---|
| Codec-rundtur och tolerans (saknat, okänt, `null`) | `:core`, JUnit |
| Repositories mot `FakeCollections` (db-testing) | JVM, varje PR |
| `CollectionContract` mot `FirestoreCollection` + Firebase-emulatorn | instrumenttest, i PR:er som rör koden (`android:ci-budget`) |
| Rules mot emulatorn, varje fält med ett ogiltigt fall | repots `tools/db/test` (projekt `demo-*`, aldrig skarpt) |
| Samlingstabellen = `db.config.json` = rules | repots test |
| Rundtur export → import utan skillnad, fixtur med varje fält satt | regel 1, repots `data-safety-backup` |

`FakeCollections` emulerar merge, offline (`online = false`) och räknar läsningar, så att JVM-testerna fångar samma
sak som emulatortestet. Bygg aldrig en `Fake…Repository` med egen minneslogik.

## Kostnad

- En lyssnare som startar efter en längre paus (ca 30 min) debiteras för **hela** sitt resultat. Lyssna på det som
  visas eller nyss hänt; äldre dagar med `observeHistory`. En skärm som läser lång historik får ett budgettest.
- Stäng lyssnare när skärmen lämnas (`WhileSubscribed(5_000)`); en delad lyssnare per samling är billigare än en per
  skärm.

## Webben

`@kodhast/db/web` (TypeScript-källkod via `github:Kodhast/db#v<version>`): `openDatabase(app, "<databas>")`,
`userCollection(paths, namn, { db, codec, brake, listLimit })`, samma `CallBrake`, `ListLimit`, `SchemaPolicy` och
`DbPaths` som i Kotlin. Webbläsarramarna: skill `android:webb`.

## Ändra biblioteket

Saknas något (en ny läsform, en hjälpare): lägg det i Kodhast/db, inte i appen. Där gäller repots CLAUDE.md:
Kotlin och TS ändras i samma PR med samma testfall, kontraktstestet mot fake och emulator, versionen höjs i
`android/gradle.properties` och `package.json`, och appen tar den nya versionen efter **Actions → Publicera**.

## Anti-mönster

- `FirebaseFirestore`, `CollectionReference` eller `DocumentReference` i appen (utom DI-modulen och flyttens råa
  skrivningar via biblioteket).
- En egen kopia av `FirestoreCollection`, spärren eller felmappningen.
- `try/catch` runt Firestore i ett repository; egen `Map`-parsning i stället för en codec.
- En lyssnare på en hel, växande samling för en skärm som bara visar de senaste dagarna.
- Rules med jokertecken, eller utan `limit`-krav på listfrågor.
