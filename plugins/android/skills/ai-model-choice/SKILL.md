---
name: ai-model-choice
description: "Modellval för Claude i alla Mats projekt (Android-repona, android-ui, Husjakt, VeckansMat) – modellen väljs per tråd och uppgift, lagom modell och effort per tråd och steg (Haiku för enkla saker, Sonnet för mekaniskt arbete, Opus 5.5 för design, mockup och större flyttar, Fable 5.2 bara när Mats själv ber om det, som konsultuppdrag och aldrig samordning, med Medium/High effort; veckotaket: koordinator Opus 5.5, rutinjobb Sonnet 5.5), och vilken modell som helst får skapa en PR. Ladda när arbete planeras, när modell eller effort väljs för sessionen, en agent eller ett issues Agent · modell · effort, och före en dyr uppgift (stor refaktorering, flera agenter, lång session). Trigger-ord: modell, modellval, effort, Opus, Fable, Sonnet, Haiku, /model, dyrt, kostnad, tokens, Agent · modell · effort."
---

# Modellval för Claude (läge november 2026)

Enda källan för modellvalet. Repons CLAUDE.md har regeln i korthet och länkar hit; skills och
agenter som anger modell (issuets **Agent · modell · effort**, agenternas `model`) följer tabellen.

## Regeln

- **Veckotaket** (Mats 2026-12-04, alla nuvarande och kommande projekt): Mats riskerar att slå i
  veckotaket på Max-planen mot slutet av ungefär varannan vecka, så modellvalet sparar där det går.
  **Koordinatorn kör Opus 5.5.** **Trådar för rutinjobb, uppslag, mätningar, städning av issues
  och små mekaniska ändringar startar på Sonnet 5.5.** **Trådar för kod, design och planer startar
  på Opus 5.5.** Fable 5.2 bara på Mats egen begäran. Raderna nedan går efter detta där de
  skiljer sig.
- **Lagom modell och effort per tråd och steg** (Mats 2026-12-01, påpekat flera gånger): aldrig
  kraftigare än jobbet kräver. **Haiku** för enkla saker, **Sonnet** för mekaniskt arbete,
  **Opus** för design, mockup, nya komponenter och större flyttar, **Fable** bara när uppgiften
  kräver det. Ett mekaniskt steg läggs på en Sonnet- eller Haiku-agent eller en egen Sonnet-tråd,
  också när huvudtråden går på Opus.
- **Modellen väljs per tråd och uppgift** efter tabellen nedan. **Vilken modell som helst får
  skapa en PR** (Mats 2026-11-23): en PR granskas på sitt innehåll, inte på vilken modell som
  skrev den, och ingen kontroll i efterhand jämför commits med modellen.
- **Förval: Opus 5.5** (`claude-opus-5-5`) – kod, issues, tester och granskning som inte är
  mekaniska, när inget i tabellen talar för en annan modell. Är jobbet mekaniskt eller enkelt är
  förvalet fel: ta Sonnet eller Haiku.
- **Fable 5.2** (`claude-fable-5-2`) **används bara när Mats själv ber om det** (Mats 2026-12-04):
  ingen tråd, agent eller koordinator väljer Fable på eget initiativ, inte heller för uppgifter
  som annars motiverar den (arkitektur- eller datamodelldesign, knepiga integrationer som Health
  Connect, långa agentuppgifter, buggar Opus 5.5 redan misslyckats med). Tycker en tråd att
  Fable skulle behövas föreslår den det i en mening och väntar på hans ok.
- **Fable 5.1 används inte längre.** Fable 5.2 är billigare per token, snabbare och starkare.
- **Planera med Fable, genomför med Opus** när det går.
- **Fable koordinerar aldrig** (Mats 2026-12-03, alla projekt): Fable 5.2 tar bara
  konsultuppdrag – en analys eller en svår uppgift med tydligt slut – och lämnar sedan tillbaka.
  Koordinatorn, en tråd som driver ett issue till merge, samordning mellan trådar, att skriva in
  ok, beställa trådar, bevaka PR:er och merga går alltid på Opus 5.5 (eller billigare). Behövs
  Fable mitt i ett genomförande: starta en agent med `model: fable` för just den delen, eller en
  egen kort tråd, och fortsätt själv på Opus. En tråd som märker att den går på Fable utan att
  uppdraget är ett konsultuppdrag säger det till Mats och föreslår byte till Opus.

| Uppgift | Modell |
|---|---|
| Enkla saker: uppslag och läsning (loggar, data, sökningar), enkla rättelser av text eller dokument | Haiku (`claude-haiku-5-5`) |
| Mekaniskt arbete: versionshöjningar, byte till ny biblioteksversion, små rättelser, releaser, en fil, en komponent enligt mönstret, ett test | Sonnet (`claude-sonnet-5-5`) |
| Design, mockup, nya komponenter, större flyttar, flera lager, datamodell, migrering, granskning | Opus 5.5 |
| Konsultuppdrag som Mats själv bett om: svår analys, svår arkitektur, knepiga integrationer, buggar Opus inte klarat – aldrig samordning | Fable 5.2 · medium/high |

**Effort** följer samma tanke: låg eller standard för mekaniskt arbete, medium eller high bara när
uppgiften kräver tänkande. Räcker Sonnet med standard, välj inte högre.

**Agenter** anger alltid en egen `model` efter jobbet, aldrig `inherit` (Mats 2026-11-10: en
granskare ska köra lämplig modell för jobbet, precis som en tråd). Granskare: `opus`.
CI-doktor och testskrivare: `sonnet`.

**Inbyggda agenttyper** har ingen frontmatter att sätta modell i. `Explore` och `Plan` är
definierade som `inherit` och ska då köra trådens modell om inte `model` anges vid start – men ett
prov 2026-11-12 gav `Explore` Opus 5.5 på en Fable-tråd utan att variabeln nedan var satt (ett
prov, orsaken inte utredd). Lita inte på något av det: ange alltid `model` när de startas, `haiku`
för `Explore` och ren sökning eller läsning, `opus` för `Plan` och `general-purpose`.
Skyddsnät: `CLAUDE_CODE_SUBAGENT_MODEL=opus` som variabel i molnmiljön (claude-android README →
Installation; i `settings.json` verkar den inte, eftersom miljöbilden inte byggs om i varje tråd).
Den gäller agenter utan `model` alls – `general-purpose` och kopierade agentfiler som
VeckansMats `svelte-file-editor` – men enligt Claude Code 2.1.322 inte `Explore` och `Plan`,
eftersom `inherit` går före variabeln (i äldre versioner, t.ex. 2.1.42, vann variabeln över all
modell – då blir även `sonnet`-agenter Opus). Hooken `repo-sync` säger till när variabeln saknas.
Bara i molnsessioner; lokalt gäller regeln ovan.

## Trådens modell (Mats 2026-11-16)

Den som startar en tråd – koordinatorn eller Mats – väljer modell efter tabellen ovan utifrån
trådens **hela** uppgift, inte dess första steg.

- **Design, flera lager eller en större flytt → Opus 5.5.**
- **Mekaniskt arbete → Sonnet, också som hel tråd** (Mats 2026-12-01): versionshöjningar, byte
  till ny biblioteksversion, små rättelser och releaser, även i flera repon, när varje repo är
  samma mekaniska steg. Kräver kedjan omdöme per repo (som flytten i v47 nedan) → Opus.
- **Enkla uppslag → Haiku**, helst i en agent.
- **Rutinjobb, uppslag, mätningar och städning av issues → Sonnet 5.5** (Mats 2026-12-04).
- **Läsning, utredning och att skriva ett issue → Opus 5.5** (eller Haiku i en agent), aldrig Fable.
- **En Fable-tråd lämnar över** när beslutet som motiverade Fable är taget – planen eller designen
  klar. Samordning efteråt (skriva in ok, beställa trådar, följa upp) går i en Opus-tråd.
- **Koordinatorn och en tråd som ska genomföra ett issue startas aldrig på Fable**, inte heller
  när Mats skrivit "med fable" om förfiningen: förfiningen är konsultuppdraget, genomförandet
  startas på Opus. Skäl: 2026-12-02–03 körde tråden "Bygg stöd för flytten till Avanza" vidare
  på Fable från förfiningen genom fyra PR:er med samordning och bevakning.

Skäl: veckomätning v47 (claude-android #88) hittade en läsuppgift på Fable, en designtråd som
fortsatte samordna på Fable och en flytt i sex repon på Sonnet som missade en versionshöjning.

## Kostnadsspärrar för Fable 5.2

- **Säg först varför.** Innan du byter till Fable 5.2: skriv kort varför uppgiften kräver den och
  vilken effort som används. I ett issue står det i **Agent · modell · effort**.
- **Medium** (Claude Codes standard) eller **High** effort. Undvik **Max**: kostnaden per uppgift
  kan bli ungefär dubbla Fable 5.1:s.
- Fable 5.2 på High motsvarar ungefär Opus 5.5 på Max i kod, till ungefär halva kostnaden per
  uppgift – jämför alltså med Opus på Max, inte Opus på standard.
- **Inget fast mode** ($16/$80) om inte farten verkligen spelar roll.
- Mats har Max-planen och riskerar veckotaket (se Regeln): Fable bara på hans begäran, och då
  på planering eller svåra problem; genomförandet lämnas tillbaka till Opus 5.5.

## Referenspriser (per 1M tokens, Anthropics listpriser)

| Modell | In / ut | Cacheläsning |
|---|---|---|
| Opus 5.5 | $4 / $20 | $0,20 |
| Fable 5.2 | $8 / $40 | $0,20 |
| Fable 5.2 fast mode | $16 / $80 | – |

Modell-ID: `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-fable-5-2`.

## Håll aktuellt

Modeller och priser ändras. Gäller frågan de senaste modellerna eller priserna: kontrollera med en
webbsökning innan tabellen används, och märk leverantörens egna jämförelser som sådana.
