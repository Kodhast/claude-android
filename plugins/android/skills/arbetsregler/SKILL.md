---
name: arbetsregler
description: "Mats gemensamma arbetsregler för alla projekt: när en plan och hans ok krävs före kod, när en tråd mergar själv, instabila tester, ärliga svar, tider i svensk tid, tokentak, ny tråd, agenter, direktlänkar och att pausa när GitHub krånglar. Ladda innan arbete påbörjas eller planeras, innan en PR skapas eller mergas, och när det är oklart om något kräver ett ok. Trigger-ord: kör, plan-godkänd, liten ändring, får jag, flaky, UTC, överlämning, GitHub nere, rate limit."
---

# Gemensamma arbetsregler (alla Mats projekt)

Enda källan för reglerna nedan. Repons CLAUDE.md har dem i korthet och länkar hit. Repons egna
säkerhetsregler gäller ovanpå (Husjakts invarianter och skarpa data, VeckansMats publika repo,
Actions-minuterna i de privata repona) – de lättas inte av något här.

## Plan före kod – bara för större saker (Mats 2026-11-10)

| Ändring | Före kod | PR och merge |
|---|---|---|
| **Större:** nytt eller ändrat beteende, ny skärm eller vy, flera lager, datamodell, migrering, ny källa eller nytt beroende, eller ett verkligt vägval | Plan i ett GitHub-issue (`refine-issue`) och Mats ok: "kör" i tråden eller etiketten `plan-godkänd` | Tråden driver till merge utan fler frågor när CI är grönt |
| **Liten:** buggfix där själva rättningen är liten (en fil, inget nytt beteende) – en uppenbar bugg som kräver en större åtgärd är större –, dokument, kommentarer, text, beroendebump utan API-ändring, test, ren städning i en fil | Inget issue krävs | PR-texten har raden `Liten ändring: <varför>`; tråden mergar själv när CI är grönt |

- **Osäker? Då är den större.** Att kalla något litet för att slippa vänta är just felet som
  VeckansMat beslut 0018 skrevs efter (en PR mergades utan att ägaren sett planen).
- Raden `Liten ändring:` gör bedömningen synlig i PR:en, så att Mats kan se och säga emot i
  efterhand. VeckansMats plan-kontroll godtar den.
- Mockup före ny GUI gäller oavsett storlek (`mockup`).
- Ett "kör" eller `plan-godkänd` gäller planen i issuet. Växer arbetet utanför planen: stanna och
  säg det, eller skriv ett tillägg i issuet och få ett nytt ok.
- Mats beslut, även de han tar i en tråd, skrivs in i issuet eller i repots regler – inte bara i
  chatten.
- **Varje issue skrivs med repots förfina-skill** (`android:refine-issue`, VeckansMats
  `refine-issue`, Husjakts `forfina`; tabellen i `arbetsflode`) – även när en granskning, en
  annan tråd eller koordinatorn skapar det. Ett issue skrivet direkt med `issue_write` är ett
  utkast: det förfinas innan det genomförs. Inget issue behövs för en liten ändring, men skrivs
  ett, gäller samma sak.

## Driva arbetet (Mats 2026-10-18 och 2026-11-10)

- **Driv igenom utan bekräftelsefrågor.** När Mats sagt "kör" eller planen är godkänd genomförs
  allt till merge. Fråga bara det som är viktigt: ett val som ändrar målet, något som inte går att
  ångra (skarp data, release, radering, något som skickas utanför projektet) eller en motsägelse i
  det han bett om. Ett val som går att ändra i efterhand görs och redovisas.
- **Gör det som begärts, inget mer** (2026-12-22): minsta ändringen som löser uppgiften helt. Annat
  som borde göras listas sist i svaret eller PR:en och lämnas orört. Gissa inte på en oklarhet som
  ändrar resultatet: slå upp den, eller säg vilken tolkning du valde. Skäl: Sonnet 5.6 gör ibland
  ändringar ingen bett om, och gissar oftare när den uppmanas att driva på utan frågor, som i
  punkten ovan (Anthropics promptguide för Sonnet 5.6, som också säger att regeln hjälper mindre i kod).
- **En PR i taget per repo.** Nästa öppnas först när den förra är mergad, kontrollerat via GitHub
  (`pull_request_read`), inte antaget. Gäller också trådar som arbetar parallellt i samma repo.
- **Svar till Mats på svenska**, korta. Kod och identifierare följer repots språkregel.
- **Mats beslut skrivs ner där nästa tråd hittar dem**: i issuet eller repots regler, och det som
  gäller alla repon här. En tråd som bara minns ett beslut i chatten tappar det.

## Instabila tester (Mats 2026-11-10)

Ett test som ibland faller utan att koden ändrats kostar en körning varje gång. Chansa inte.

- Kör inte om för att få grönt, och skriv inte av felet som en slump.
- Samla belägget: körningens länk, felet, och artefakter som trace och skärmdump.
- **Fråga Mats om ett issue ska skrivas för att göra testet stabilt.** Säger han ja: skriv
  issuet med belägget, en trolig orsak (märkt som obevisad) och vad som ska rättas. Gör testet
  deterministiskt, eller rätta appen om felet ligger där. Ett test får aldrig tas bort, hoppas
  över eller försvagas. Orsaken jagas lokalt med `felsokning` (höj felfrekvensen tills felet går
  att jaga).
- Föll testet i en PR som inte rör koden det testar: säg det i PR:en, med en länk till issuet.
  Mats avgör om PR:en får vänta på rättningen.

## Ärliga svar (Mats 2026-11-10)

Säg emot när Mats har fel, och säg varför. Inget beröm för frågan, inga artighetsfraser, inga
ursäkter, ingen utfyllnad. Säg vad som är osäkert eller inte kontrollerat. Ett nej mjukas inte upp.

## Direktlänk till sidan Mats ska göra något på (Mats 2026-11-16)

När Mats ska göra något själv – i Cloudflare, GitHub, Google Play, Firebase, en Claude-miljö
eller någon annan tjänst – får varje steg en länk direkt till sidan där det görs, inte bara en
sökväg i menyerna att klicka sig fram efter.

- Länka så djupt det går: repots inställningssida, rätt workflow, rätt Cloudflare-projekt.
  Kontots id hör till länken i Cloudflare (`https://dash.cloudflare.com/<konto-id>/…`); är det
  okänt, länka `https://dash.cloudflare.com/?to=/:account/…`, som väljer kontot åt Mats.
- Menyvägen står kvar efter länken, så att steget går att följa om sidan flyttat.
- Kunde du inte kontrollera att länken leder rätt, säg det.

## GitHub krånglar: pausa (Mats 2026-12-02)

När GitHub självt inte svarar eller inte kör, försöker tråden inte igen. Den säger till och väntar.

- **En körnings status kollas högst två gånger.** Bevakningen sköts av `subscribe_pr_activity`,
  där händelserna väcker tråden. En egen statuskoll – `send_later`, en check-in eller ett nytt
  anrop i samma tur – görs högst två gånger för samma körning, och den andra tidigast 15 minuter
  efter push: en normal kö i Actions tar några minuter. Ingen `sleep`-slinga, ingen polling.
- **Fast i `queued`**, `startup_failure` eller ingen körning alls efter push, vid andra kollen → pausa.
- **API- eller nätverksfel mot GitHub** (5xx, timeout, avbruten anslutning, 429 eller 403 som säger
  rate limit, `gh api` som inte svarar) → pausa direkt. Inget nytt försök, ingen omkörning,
  ingen tom commit.
- **Pausa** betyder: checklistan visar vad som väntar, ett kort svar till Mats börjar med vad som
  står still, länkar körningen (`…/actions/runs/<id>`) eller säger vilket anrop som föll, och
  säger vad han gör för att det ska gå vidare ("skriv kör igen"). Sedan avslutas turen, utan ny
  `send_later` för samma sak. Arbete som inte beror på GitHub får göras klart först. Det är ett
  besked, ingen fråga om lov – "Driv igenom utan bekräftelsefrågor" gäller som vanligt.
- **Gäller också schemalagda uppgifter:** de skriver vad som stod still och försöker inte igen.
- **Undantag:**
  - `git push` vid nätverksfel följer miljöns omförsök (upp till fyra, med paus emellan) – ett
    anrop, ingen statuskoll. Faller det fjärde, pausa.
  - Rött jobb är rött CI, inget krångel: skill `arbetsflode` → Bevaka till merge.
  - 401, 404 och 403 utan rate limit betyder behörighet eller fel adress: säg det med en
    direktlänk (ovan).

## Modell efter jobbet (Mats 2026-11-10)

Varje tråd, session och agent kör den modell jobbet kräver – lagom kraftig, aldrig kraftigare.
Tabellen och hur en tråds modell väljs står i skill `ai-model-choice`. Agenter har en egen `model` i frontmattern, aldrig
`inherit`: annars granskar en granskare på Fable bara för att tråden råkar gå på Fable.
Granskare kör Opus 5.6. Detsamma gäller de inbyggda agenttyperna (`Explore`, `Plan`,
`general-purpose`), som saknar egen modell: ange `model` när de startas (skill
`ai-model-choice` → Agenter).

Veckotaket (Mats 2026-12-04): koordinatorn kör Opus 5.6; trådar för rutinjobb, uppslag, mätningar,
städning av issues och små mekaniska ändringar startar på Sonnet 5.6; kod, design och planer på
Opus 5.6; Fable 5.2 bara när Mats själv ber om det (`ai-model-choice` → Regeln).

## Tider i svensk tid (Mats 2026-11-10)

Tider till Mats skrivs i svensk tid (`Europe/Stockholm`): CEST är UTC+2, CET UTC+1. GitHub,
Actions, cron och loggar räknar i UTC – citera en UTC-tid bara med den svenska bredvid. Kod,
cron-uttryck och tidsstämplar i filer ändras inte.

## Tokentak och agenter (Mats 2026-11-10)

- **Går sessionen i taket för tokens:** committa och pusha det som är klart, säg läget i en
  mening och fortsätt där det slutade när nya tokens finns – utan att fråga om det som redan är
  avgjort. Inget lämnas halvgjort eller avrundas i förtid. Kan sessionen schemalägga sin
  återkomst gör den det.
- **Ny tråd när tråden blivit lång (Mats 2026-11-15).** Varje steg läser om hela kontexten, så
  en lång tråd blir dyr per steg (flytten till Kodhast nådde ~330 000 tokens). Byt när något av
  detta inträffar: kontexten passerar **~150 000 tokens**, sammanhanget har komprimerats en
  gång, eller **tre PR:er** är mergade i tråden – och det finns mer kvar att göra. Efter en
  komprimering byts tråden bara när det återstår minst en hel PR eller ett nytt beslut; är resten
  mindre, som att göra klart en pågående PR, görs den klart i samma tråd (Mats 2026-11-16). Skälet
  är kvaliteten, inte kostnaden – efter komprimeringen är kontexten liten igen – men komprimeringen
  är en automatisk sammanfattning som tappar beslut, vad som prövats och varför, medan
  överlämningen i issuet skrivs med avsikt och ligger kvar. Byt aldrig
  mitt i ett steg: pågående PR mergas eller pushas först. Överlämningen skrivs som en kommentar
  i issuet (eller planen): läget, kvarvarande steg i ordning, öppna beslut och fynd, och vad
  som redan körts. I en projekttråd ber tråden koordinatorn starta en ny tråd med länken och
  föreslagen modell för det som återstår (`ai-model-choice`, ofta lättare än början), säger det
  till Mats i en mening och avslutar. Utanför projekt: samma kommentar, och Mats startar den nya
  sessionen.
- **Agenter parallellt är tillåtet, inte förval.** Använd dem för oberoende delar (egna filer
  eller en egen worktree) när det sparar verklig tid; en tråd som klarar jobbet själv gör det
  själv, eftersom varje agent kostar tokens. Granska agentens resultat och kör kontrollerna
  själv före push – rapporten är ett påstående.
