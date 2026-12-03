# Regional varieties: the plan

A plan only: none of this is built. The owner asked on 1 December 2026 for a plan for regional varieties ("Arabic varieties. Spanish dialects. African English/French/Portuguese… We will need Indian English etc too"), and for the order in which Lumenary builds to follow population ("What we build should follow population").

## The principle

Varieties are set side by side and **never ranked** as better or worse, more or less correct, or more or less "real". The courses already work this way: *ônibus* and *autocarro*, *soixante-dix* and *septante*, *colour* and *color* are all correct. Population decides only the order in which the plan is built: a variety more people speak gets its unit or course sooner. It says nothing about the variety itself, and the units must not either.

Rude or offensive words that are part of a variety (Rioplatense *lunfardo*, Québec *sacres*, Mexican *güey*) are **labelled, not taught**: a unit says what a word is, how strong it is and who might say it, so a learner understands it and is not caught out, but no exercise asks for it.

## How population is counted

`scripts/variety-population.mjs` counts each variety from one cited, dated dataset, Unicode CLDR 49's `supplemental/territoryInfo.json` (the pinned `cldr-core`), the same data as `scripts/speakers.mjs`:

- **Population** is the sum, over the variety's countries, of each country's population times the share CLDR gives the language there (`populationPercent`, first and second language alike), rounded to the nearest thousand.
- **The language counted** is CLDR's own code for the variety where it has one (`arz` Egyptian, `ary` Moroccan, `arq` Algerian, `aeb` Tunisian, `apc` Levantine, `apd` Sudanese, `mey` Hassaniya, `pcm` Nigerian Pidgin, `kri` Krio, `jam` Jamaican, `ht` Haitian, `kea` Cape Verdean Creole, `yue` Cantonese, `wuu` Wu, `nan` Min Nan, `hak` Hakka, `ur` Urdu, `syl` Sylheti, `rkt` Rangpuri, `ms` Malay, `gsw` Swiss German, `bar` Bavarian, `ryu` Okinawan), counted in every territory CLDR lists it in. Otherwise it is the language itself (`en`, `es`, `fr`, `pt`, `ru`, `sw`, `bn`) in the variety's countries. CLDR has no figures for Gulf, Iraqi or Yemeni Arabic (`afb`, `acm`, the Yemeni codes), so those count `ar` in their countries; that includes everyone CLDR counts as using Arabic there.
- **One person counts once.** Where CLDR lists one language under two scripts in a country (`yue` and `yue_Hans` in China, `nan` and `nan_Hant`), the larger share counts.
- **The countries of a variety are a judgement**, and every one is in the tables below (the "Countries" column; "all" means every territory CLDR lists the code in). A country can only go to one variety of a language, so Colombia is counted as Andean although its coast speaks Caribbean Spanish, and Paraguay goes with Rioplatense.
- **Sub-national varieties have no figure.** CLDR counts by country, so Kansai Japanese, colloquial Jakarta Indonesian and regional colloquial Hindi cannot be counted. They are listed in their language's table with no figure, and stay out of the queue; so do Cameroonian Pidgin and Chittagonian, which CLDR does not count.

"Lessons mentioning it now" counts the lessons of the language's course taught in English that mention the variety (a regular expression per variety, in the script). It measures how much is already there to build on, not how well a variety is taught.

Run `node scripts/variety-population.mjs` after changing the script or the lessons: it rewrites every table below. `tests/varieties.test.ts` fails when they are out of date.

## Formats

- **Already taught:** the course's own standard, or a variety it teaches side by side throughout (Brazilian and European Portuguese; British and American spelling and words; the German of Germany, Austria and Switzerland; Spain and Latin America; Belgian and Swiss French).
- **Add-on unit:** six lessons inside the existing course, for a variety mutually intelligible with what the course teaches. Taking Rioplatense Spanish as the model: (1) *voseo* (*vos tenés*, *vení*); (2) *sheísmo* and the sound of Buenos Aires and Montevideo; (3) *lunfardo* and everyday slang, rude words labelled, not taught; (4) getting around (*colectivo*, *subte*, directions); (5) food and money (*facturas*, *asado*, prices, *mate*); (6) a listening and reading lesson with an original dialogue. A unit sits after B1, where a learner has the grammar to notice the differences, and is optional. It is written once per course that teaches the language, in that course's teaching language.
- **Full course:** for a spoken variety too far from the standard to be a unit (the Arabic varieties, given the diglossia with Modern Standard Arabic) and for separate languages that are often called varieties (Cantonese, Urdu, Swiss German, the pidgins and creoles). Spoken varieties without a settled written standard stop at B2 (24 lessons); the rest run A1 to C2 (36 lessons).
- **Teaching-side choice:** Bengali, Swahili and Indonesian are languages Lingua teaches *in* but has no course *for*. Their varieties decide how the explanations are written, not what is built.

## Build next

The ten varieties with the most speakers that are not yet taught:

<!-- varieties:next -->
1. **Urdu** (`hi`), full course: 313.1 M
2. **Indian English** (`en`), add-on unit: 267.7 M
3. **Pakistani English** (`en`), add-on unit: 126.2 M
4. **Nigerian English** (`en`), add-on unit: 125.5 M
5. **Mexican Spanish** (`es`), add-on unit: 108.5 M
6. **Andean Spanish** (`es`), add-on unit: 95.0 M
7. **Wu (Shanghainese as the reference)** (`zh`), full course: 85.0 M
8. **Cantonese** (`zh`), full course: 81.7 M
9. **Philippine English** (`en`), add-on unit: 75.7 M
10. **Egyptian Arabic** (`ar`), full course: 71.2 M
<!-- /varieties:next -->

## The combined build queue

Every add-on unit and full course in the plan, by population, most first:

<!-- varieties:queue -->
| # | Variety | Language | Population | Format | Taught in |
|---:|---|---|---:|---|---|
| 1 (build next) | Urdu | `hi` | 313.1 M | full course | en, hi |
| 2 (build next) | Indian English | `en` | 267.7 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 3 (build next) | Pakistani English | `en` | 126.2 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 4 (build next) | Nigerian English | `en` | 125.5 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 5 (build next) | Mexican Spanish | `es` | 108.5 M | add-on unit | en (planned pt) |
| 6 (build next) | Andean Spanish | `es` | 95.0 M | add-on unit | en (planned pt) |
| 7 (build next) | Wu (Shanghainese as the reference) | `zh` | 85.0 M | full course | zh, en |
| 8 (build next) | Cantonese | `zh` | 81.7 M | full course | en, zh |
| 9 (build next) | Philippine English | `en` | 75.7 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 10 (build next) | Egyptian Arabic | `ar` | 71.2 M | full course | en |
| 11 | Congolese French (DRC, Congo) | `fr` | 62.6 M | add-on unit | en, ar |
| 12 | East African English (Kenyan, Ugandan, Tanzanian) | `en` | 59.5 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 13 | Rioplatense Spanish (Buenos Aires/CABA, Montevideo) and Paraguayan | `es` | 55.0 M | add-on unit | en (planned pt) |
| 14 | Gulf / Peninsular Arabic | `ar` | 54.3 M | full course | en |
| 15 | Caribbean Spanish | `es` | 50.7 M | add-on unit | en (planned pt) |
| 16 | Nigerian Pidgin (Naijá) | `en` | 49.7 M | full course | en |
| 17 | Russian in Ukraine, Belarus, Kazakhstan and Central Asia | `ru` | 47.0 M | add-on unit | en |
| 18 | Levantine Arabic | `ar` | 43.7 M | full course | en, fr |
| 19 | Central American Spanish | `es` | 40.8 M | add-on unit | en (planned pt) |
| 20 | Hokkien / Min Nan (incl. Taiwanese) | `zh` | 40.7 M | full course | en, zh |
| 21 | Algerian Arabic (Darja) | `ar` | 39.0 M | full course | fr, en |
| 22 | Hakka | `zh` | 35.4 M | full course | zh, en |
| 23 | Maghreb French | `fr` | 35.4 M | add-on unit | en, ar |
| 24 | Canadian English | `en` | 33.8 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 25 | US Spanish | `es` | 32.8 M | add-on unit | en (planned pt) |
| 26 | Moroccan Arabic (Darija) | `ar` | 32.5 M | full course | fr, en |
| 27 | Sudanese Arabic | `ar` | 30.8 M | full course | en |
| 28 | Australian and New Zealand English | `en` | 30.8 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 29 | Iraqi Arabic | `ar` | 28.6 M | full course | en |
| 30 | Malaysian Malay (with Singapore and Brunei) | `id` | 27.5 M | full course | en, id |
| 31 | Sahel and coastal West African French | `fr` | 25.4 M | add-on unit | en, ar |
| 32 | Angolan Portuguese | `pt` | 24.9 M | add-on unit | en, es |
| 33 | Yemeni Arabic | `ar` | 23.8 M | full course | en |
| 34 | Bavarian and Austrian dialects | `de` | 22.8 M | add-on unit | en |
| 35 | Taiwan Mandarin (Guoyu: Traditional characters, zhuyin, vocabulary) | `zh` | 22.4 M | add-on unit | en |
| 36 | Cameroonian French | `fr` | 21.1 M | add-on unit | en, ar |
| 37 | South African English | `en` | 18.7 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 38 | Chilean Spanish | `es` | 18.3 M | add-on unit | en (planned pt) |
| 39 | Rangpuri | `bn` | 17.0 M | full course | bn, en |
| 40 | Singapore and Malaysian English | `en` | 12.1 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 41 | Québec and Canadian French | `fr` | 11.3 M | add-on unit | en, ar |
| 42 | Tunisian Arabic | `ar` | 10.8 M | full course | fr, en |
| 43 | Ivorian French (incl. Nouchi) | `fr` | 10.2 M | add-on unit | en, ar |
| 44 | Singapore and Malaysian Mandarin (Huayu) | `zh` | 9.6 M | add-on unit | en |
| 45 | Haitian Creole | `fr` | 9.5 M | full course | fr, en |
| 46 | Hassaniya Arabic | `ar` | 9.3 M | full course | fr, ar |
| 47 | Mozambican Portuguese | `pt` | 9.0 M | add-on unit | en, es |
| 48 | Krio (Sierra Leone) | `en` | 8.7 M | full course | en |
| 49 | Swiss German (Schweizerdeutsch) and Alsatian | `de` | 8.4 M | full course | de, en, fr |
| 50 | Sylheti | `bn` | 8.4 M | full course | bn, en |
| 51 | Ghanaian English | `en` | 7.3 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 52 | Caribbean English | `en` | 6.4 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 53 | Irish English | `en` | 5.1 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) |
| 54 | Senegalese French | `fr` | 4.9 M | add-on unit | en, ar |
| 55 | Portuguese of Guinea-Bissau, Cape Verde, São Tomé and Príncipe and Timor-Leste | `pt` | 3.7 M | add-on unit | en, es |
| 56 | Jamaican Creole (Patwa) | `en` | 2.7 M | full course | en |
| 57 | Equatoguinean Spanish | `es` | 1.6 M | add-on unit | en (planned pt) |
| 58 | Okinawan and the Ryukyuan languages | `ja` | 0.9 M | full course | ja, en |
| 59 | Cape Verdean Creole (Kriolu) | `pt` | 0.6 M | full course | pt, en |
<!-- /varieties:queue -->

## Language by language

In the order of Lingua's languages by speakers. Each starts with a verdict: how much the varieties matter to a learner.

### English

**Major issue.** Far more people speak English in India, Pakistan, Nigeria, the Philippines and East Africa than in Britain, and a learner will hear their Englishes as often as British or American. Their sounds, words and politeness differ enough to trip a listener up, though all are mutually intelligible in writing. The course already sets British and American side by side and mentions Indian, Nigerian and Australian English often.

<!-- varieties:en -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| US English | `en` | US | 328.3 M | already taught |  |  | 35/36 |
| Indian English | `en` | IN | 267.7 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 24/36 |
| Pakistani English | `en` | PK | 126.2 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 1/36 |
| Nigerian English | `en` | NG | 125.5 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 20/36 |
| Philippine English | `en` | PH | 75.7 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 3/36 |
| British English | `en` | GB | 67.1 M | already taught |  |  | 35/36 |
| East African English (Kenyan, Ugandan, Tanzanian) | `en` | KE, UG, TZ | 59.5 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 15/36 |
| Nigerian Pidgin (Naijá) | `pcm` | all | 49.7 M | full course | en | 36 lessons (A1–C2) | 3/36 |
| Canadian English | `en` | CA | 33.8 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 20/36 |
| Australian and New Zealand English | `en` | AU, NZ | 30.8 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 27/36 |
| South African English | `en` | ZA | 18.7 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 12/36 |
| Singapore and Malaysian English | `en` | SG, MY | 12.1 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 8/36 |
| Krio (Sierra Leone) | `kri` | all | 8.7 M | full course | en | 24 lessons (A1–B2) | 0/36 |
| Ghanaian English | `en` | GH | 7.3 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 10/36 |
| Caribbean English | `en` | JM, TT, BB, BS, GY, BZ, AG, DM, GD, KN, LC, VC | 6.4 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 6/36 |
| Irish English | `en` | IE | 5.1 M | add-on unit | all English courses (en, es, zh, hi, ar, fr, sw; planned pt, bn, ru, id) | 6 lessons in each course | 23/36 |
| Jamaican Creole (Patwa) | `jam` | all | 2.7 M | full course | en | 24 lessons (A1–B2) | 2/36 |
| Cameroonian Pidgin | `wes` | all | no CLDR figure | full course | en, fr | 24 lessons (A1–B2) | 0/36 |
<!-- /varieties:en -->

- **Indian English:** syllable-timed rhythm and retroflex consonants; *lakh* and *crore*, *prepone*, *cousin-brother*; *kindly* and *do the needful* as politeness; Hinglish as part of how it is spoken.
- **Pakistani English:** much that it shares with Indian English, Urdu loanwords, the register of the press and the office.
- **Nigerian English:** stress and tone; *I'm coming* (wait for me), *flash* (a missed call); *Oga*, *Aunty* and other forms of respect; Pidgin words in everyday English.
- **Nigerian Pidgin, Krio, Jamaican Creole and Cameroonian Pidgin** are languages of their own, related to English, and get full courses taught in English.

### Chinese

**Major issue.** The course teaches Mainland Mandarin in Simplified characters and already shows Traditional characters and Taiwan's words where they differ. Taiwan also teaches zhuyin (bopomofo) instead of pinyin, and speaks with its own sound. Cantonese, Wu (Shanghainese), Min Nan (Hokkien, Taiwanese) and Hakka are separate languages: they share Chinese writing but not speech, and each would be a course of its own, taught in English and in Mandarin.

<!-- varieties:zh -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Mainland Mandarin (Putonghua, Simplified) | `zh` | CN | 1274.4 M | already taught |  |  | the course's standard |
| Wu (Shanghainese as the reference) | `wuu` | all | 85.0 M | full course | zh, en | 24 lessons (A1–B2) | 7/36 |
| Cantonese | `yue`, `yue_Hans` | all | 81.7 M | full course | en, zh | 36 lessons (A1–C2) | 10/36 |
| Hokkien / Min Nan (incl. Taiwanese) | `nan`, `nan_Hant` | all | 40.7 M | full course | en, zh | 24 lessons (A1–B2) | 7/36 |
| Hakka | `hak`, `hak_Hant` | all | 35.4 M | full course | zh, en | 24 lessons (A1–B2) | 2/36 |
| Taiwan Mandarin (Guoyu: Traditional characters, zhuyin, vocabulary) | `zh_Hant` | TW | 22.4 M | add-on unit | en | 6 lessons in each course | 30/36 |
| Singapore and Malaysian Mandarin (Huayu) | `zh` | SG, MY | 9.6 M | add-on unit | en | 6 lessons in each course | 16/36 |
<!-- /varieties:zh -->

- **Taiwan Mandarin unit:** Traditional characters throughout, zhuyin, the neutral tone and retroflex sounds as Taiwan says them, everyday words (*捷運*, *機車*), and how to address people.
- **Cantonese:** Jyutping romanisation, its tones, written Cantonese characters (*佢*, *嘅*, *唔*), Traditional characters, and Hong Kong's mix of English.
- **Wu:** no settled written standard, so the course stops at B2 and uses one romanisation (Wugniu) with characters as the community writes them.

### Hindi

**Major issue, because of Urdu.** Hindi and Urdu share their spoken core; their scripts (Devanagari and Nastaliq) and formal vocabularies (Sanskrit and Persian-Arabic) differ. The course already shows where they meet and part in 24 lessons. Urdu is a full course: through English from the start, and through Hindi as a shorter course on the script and formal vocabulary. Regional colloquial Hindi (Mumbai's Bambaiya, Hyderabadi Dakhini, the Hindi of Bihar and Kolkata) is a minor matter and a possible unit; CLDR cannot count it. Bhojpuri, Awadhi, Maithili and others are separate languages, outside this plan.

<!-- varieties:hi -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Standard Hindi | `hi` | all | 580.3 M | already taught |  |  | the course's standard |
| Urdu | `ur` | all | 313.1 M | full course | en, hi | 36 lessons via English; about 12 via Hindi (Nastaliq script and formal vocabulary) | 24/36 |
| Regional colloquial Hindi (Mumbai, Hyderabad/Dakhini, Bihar, Kolkata) | none | sub-national | no CLDR figure | add-on unit | en | 6 lessons in each course | 6/36 |
<!-- /varieties:hi -->

### Spanish

**Minor.** Every variety understands the others, and the course's broadly neutral Spanish works everywhere; it already shows Spain and Latin America side by side in every lesson. The differences a learner trips on are in listening (Caribbean and Andean sounds, *sheísmo*), forms of address (*voseo*, *ustedes*) and everyday words, which is what the units are for.

<!-- varieties:es -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Mexican Spanish | `es` | MX | 108.5 M | add-on unit | en (planned pt) | 6 lessons in each course | 28/36 |
| Andean Spanish | `es` | CO, EC, PE, BO | 95.0 M | add-on unit | en (planned pt) | 6 lessons in each course | 28/36 |
| Rioplatense Spanish (Buenos Aires/CABA, Montevideo) and Paraguayan | `es` | AR, UY, PY | 55.0 M | add-on unit | en (planned pt) | 6 lessons in each course | 20/36 |
| Caribbean Spanish | `es` | CU, DO, PR, VE, PA | 50.7 M | add-on unit | en (planned pt) | 6 lessons in each course | 9/36 |
| Peninsular Spanish (and Canarian) | `es` | ES, IC | 48.9 M | already taught |  |  | 36/36 |
| Central American Spanish | `es` | GT, HN, SV, NI, CR | 40.8 M | add-on unit | en (planned pt) | 6 lessons in each course | 16/36 |
| US Spanish | `es` | US | 32.8 M | add-on unit | en (planned pt) | 6 lessons in each course | 6/36 |
| Chilean Spanish | `es` | CL | 18.3 M | add-on unit | en (planned pt) | 6 lessons in each course | 19/36 |
| Equatoguinean Spanish | `es` | GQ | 1.6 M | add-on unit | en (planned pt) | 6 lessons in each course | 3/36 |
<!-- /varieties:es -->

- **Mexican:** *ustedes* for all plural you, *ahorita*, diminutives, *güey* and other slang labelled, getting around (*camión*, *metro*), food and money.
- **Andean:** the sound of Bogotá, Quito, Lima and La Paz, *usted* among friends, Quechua and Aymara words, diminutives.
- **Rioplatense:** the model unit above.
- **Caribbean:** final *s* softened or dropped, *l* and *r*, *guagua*, the speed of Havana, San Juan and Caracas.
- **Central American:** *voseo* again, *vos* and *usted*, *chapín*, *tico*, *pura vida*.

### Arabic

**Major issue.** The course teaches Modern Standard Arabic, the shared written standard, which nobody speaks at home (diglossia). Each spoken variety needs a course of its own, and they differ from one another as much as from the standard: Moroccan and Iraqi speakers often fall back on the standard to understand each other. The course names Egyptian, Levantine, Gulf, Iraqi and Maghrebi Arabic in its culture notes. Each spoken course uses the Arabic script with a transliteration, and points to the standard for reading. The Maghrebi courses are also taught in French, which their learners often speak.

<!-- varieties:ar -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Modern Standard Arabic | `ar` | all | 378.8 M | already taught |  |  | the course's standard |
| Egyptian Arabic | `arz` | all | 71.2 M | full course | en | 36 lessons (A1–C2) | 24/36 |
| Gulf / Peninsular Arabic | `ar` | SA, AE, KW, QA, BH, OM | 54.3 M | full course | en | 24 lessons (A1–B2) | 18/36 |
| Levantine Arabic | `apc` | all | 43.7 M | full course | en, fr | 36 lessons (A1–C2) | 27/36 |
| Algerian Arabic (Darja) | `arq` | all | 39.0 M | full course | fr, en | 24 lessons (A1–B2), sharing a Maghrebi core with Moroccan | 10/36 |
| Moroccan Arabic (Darija) | `ary` | all | 32.5 M | full course | fr, en | 24 lessons (A1–B2) | 18/36 |
| Sudanese Arabic | `apd` | all | 30.8 M | full course | en | 24 lessons (A1–B2) | 3/36 |
| Iraqi Arabic | `ar` | IQ | 28.6 M | full course | en | 24 lessons (A1–B2) | 15/36 |
| Yemeni Arabic | `ar` | YE | 23.8 M | full course | en | 24 lessons (A1–B2) | 3/36 |
| Tunisian Arabic | `aeb` | all | 10.8 M | full course | fr, en | 24 lessons (A1–B2) | 10/36 |
| Hassaniya Arabic | `mey`, `mey_Latn` | all | 9.3 M | full course | fr, ar | 24 lessons (A1–B2) | 1/36 |
<!-- /varieties:ar -->

### French

**Minor.** All varieties are mutually intelligible, and the course already sets France, Québec, Belgium, Switzerland and West and Central Africa side by side. Québec speech is the one real listening hurdle (its vowels, *tu* questions, *joual*, *sacres* labelled); African and Maghreb French have their own words and borrowings (*essencerie*, *gâter*, *s’enjailler*), which units can gather. Haitian Creole is a separate language.

<!-- varieties:fr -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| French of France | `fr` | FR | 66.3 M | already taught |  |  | the course's standard |
| Congolese French (DRC, Congo) | `fr` | CD, CG | 62.6 M | add-on unit | en, ar | 6 lessons in each course | 12/36 |
| Maghreb French | `fr` | DZ, MA, TN | 35.4 M | add-on unit | en, ar | 6 lessons in each course | 5/36 |
| Sahel and coastal West African French | `fr` | ML, BF, GN, BJ, TG, NE | 25.4 M | add-on unit | en, ar | 6 lessons in each course | 10/36 |
| Cameroonian French | `fr` | CM | 21.1 M | add-on unit | en, ar | 6 lessons in each course | 9/36 |
| Québec and Canadian French | `fr` | CA | 11.3 M | add-on unit | en, ar | 6 lessons in each course | 35/36 |
| Ivorian French (incl. Nouchi) | `fr` | CI | 10.2 M | add-on unit | en, ar | 6 lessons in each course | 15/36 |
| Haitian Creole | `ht` | all | 9.5 M | full course | fr, en | 36 lessons (A1–C2) | 3/36 |
| Belgian and Swiss French | `fr` | BE, CH, LU | 8.6 M | already taught |  |  | 29/36 |
| Senegalese French | `fr` | SN | 4.9 M | add-on unit | en, ar | 6 lessons in each course | 24/36 |
<!-- /varieties:fr -->

### Bengali

**Minor.** Bangladesh and West Bengal write and speak the same standard Bengali (*cholito bhasha*); their everyday registers (Dhaka's and Kolkata's) differ in some words (*pani* and *jol* for water) and greetings. That matters to English taught in Bengali (planned): its explanations should use words both understand and give both where they differ. Sylheti, Chittagonian and Rangpuri are separate languages; Chittagonian has no CLDR figure.

<!-- varieties:bn -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Bengali of Bangladesh (Dhaka register) | `bn` | BD | 165.3 M | teaching-side choice |  |  | no course |
| Bengali of India (Kolkata register) | `bn` | IN | 114.1 M | teaching-side choice |  |  | no course |
| Rangpuri | `rkt` | all | 17.0 M | full course | bn, en | 24 lessons (A1–B2) | no course |
| Sylheti | `syl` | all | 8.4 M | full course | bn, en | 24 lessons (A1–B2) | no course |
| Chittagonian | `ctg` | all | no CLDR figure | full course | bn, en | 24 lessons (A1–B2) | no course |
<!-- /varieties:bn -->

### Portuguese

**Major issue, already met.** Brazilian and European Portuguese differ in sound enough that a learner of one struggles with the other by ear, and in grammar (*você* and *tu*, *estou falando* and *estou a falar*, where pronouns go). The course already teaches both side by side. Angola and Mozambique write to the European norm and speak with their own sound and words (Kimbundu and Bantu loanwords); a unit each. Cape Verdean Creole is a separate language.

<!-- varieties:pt -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Brazilian Portuguese | `pt` | BR | 200.2 M | already taught |  |  | 36/36 |
| Angolan Portuguese | `pt` | AO | 24.9 M | add-on unit | en, es | 6 lessons in each course | 21/36 |
| European Portuguese | `pt` | PT | 9.8 M | already taught |  |  | 36/36 |
| Mozambican Portuguese | `pt` | MZ | 9.0 M | add-on unit | en, es | 6 lessons in each course | 20/36 |
| Portuguese of Guinea-Bissau, Cape Verde, São Tomé and Príncipe and Timor-Leste | `pt` | GW, CV, ST, TL | 3.7 M | add-on unit | en, es | 6 lessons in each course | 14/36 |
| Cape Verdean Creole (Kriolu) | `kea` | all | 0.6 M | full course | pt, en | 24 lessons (A1–B2) | 5/36 |
<!-- /varieties:pt -->

### Russian

**Minor.** Standard Russian is understood everywhere it is spoken, and regional speech within Russia (northern *okanye*, southern *g*) matters little to a learner. Russian as used in Ukraine, Belarus, Kazakhstan and Central Asia has some local words and sounds; one optional unit at most, describing usage factually.

<!-- varieties:ru -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Russian of Russia | `ru` | RU | 139.4 M | already taught |  |  | the course's standard |
| Russian in Ukraine, Belarus, Kazakhstan and Central Asia | `ru` | UA, BY, KZ, UZ, KG, TJ, TM | 47.0 M | add-on unit | en | 6 lessons in each course | 13/36 |
<!-- /varieties:ru -->

### Swahili

**Minor, and not a build today.** Lingua has no course for Swahili; it teaches English in Swahili, in standard Swahili (*Kiswahili sanifu*), which Tanzania and Kenya share. Kenya's Sheng and Congo Swahili differ more, and would matter if a Swahili course is ever planned.

<!-- varieties:sw -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Tanzanian Swahili | `sw` | TZ | 60.7 M | teaching-side choice |  |  | no course |
| Congo Swahili | `sw` | CD | 57.7 M | teaching-side choice |  |  | no course |
| Kenyan Swahili (and Sheng) | `sw` | KE | 38.4 M | teaching-side choice |  |  | no course |
| Ugandan Swahili | `sw` | UG | 37.0 M | teaching-side choice |  |  | no course |
<!-- /varieties:sw -->

### Indonesian

**Major issue.** The gap between formal Indonesian (*bahasa baku*, what Lingua writes for English taught in Indonesian) and everyday colloquial Indonesian (Jakarta's *bahasa gaul*: *gue*, *lo*, *nggak*) is wide; a course taught in Indonesian should show both. Malaysian Malay is a separate national standard, mutually intelligible with Indonesian but different in many everyday words and some spelling: a full course, through English and, shorter, through Indonesian.

<!-- varieties:id -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Formal Indonesian (bahasa baku) | `id` | ID | 180.2 M | teaching-side choice |  |  | no course |
| Malaysian Malay (with Singapore and Brunei) | `ms` | MY, SG, BN | 27.5 M | full course | en, id | 36 lessons via English; about 12 via Indonesian | no course |
| Colloquial Jakarta Indonesian (bahasa gaul) | none | sub-national | no CLDR figure | teaching-side choice |  |  | no course |
<!-- /varieties:id -->

### German

**Major issue, because of Swiss German.** The course teaches the standard German of Germany, Austria and Switzerland side by side. Swiss German (*Schweizerdeutsch*) is what Swiss people speak every day; it is a spoken language that many Germans cannot follow, and a full course (to B2), taught in German, English and French. Bavarian and Austrian dialects are a smaller hurdle and a unit.

<!-- varieties:de -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Standard German of Germany and Austria, and Swiss Standard German | `de` | DE, AT, CH, LI, LU | 92.4 M | already taught |  |  | 36/36 |
| Bavarian and Austrian dialects | `bar` | all | 22.8 M | add-on unit | en | 6 lessons in each course | 30/36 |
| Swiss German (Schweizerdeutsch) and Alsatian | `gsw` | all | 8.4 M | full course | de, en, fr | 24 lessons (A1–B2) | 17/36 |
<!-- /varieties:de -->

### Japanese

**Minor.** Standard Japanese is understood everywhere. Kansai speech (Osaka, Kyoto, Kobe) is the variety a learner meets most, on television and in comedy, and the course already mentions it in 13 lessons; a unit is possible, though CLDR cannot count it. Okinawan and the other Ryukyuan languages are separate languages, and small.

<!-- varieties:ja -->
| Variety | CLDR | Countries | Population | Format | Taught in | Size | Lessons mentioning it now |
|---|---|---|---:|---|---|---|---:|
| Standard Japanese (hyōjungo) | `ja` | all | 117.6 M | already taught |  |  | the course's standard |
| Okinawan and the Ryukyuan languages | `ryu` | all | 0.9 M | full course | ja, en | 24 lessons (A1–B2) | 9/36 |
| Kansai Japanese (Osaka, Kyoto, Kobe) | none | sub-national | no CLDR figure | add-on unit | en | 6 lessons in each course | 13/36 |
<!-- /varieties:ja -->
