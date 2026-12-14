# Flow Builder Guide (Hinglish)

Ye guide beginner ke liye hai. Agar aap 2-3 mahine baad wapas aaye aur sab bhool gaye, to bas ye padho — har **step type** aur har **field** ka matlab, purpose, kab use karna hai, aur example mil jayega. Sequence me chalo: pehle concept, phir `COLLECT` → `SELECT` → `TOOL` → `CONFIRM` → `RESPOND`.

---

## 1. Pehle badi tasveer samjho

Hamara AI agent **deterministic** hai. Matlab AI har turn me sirf ek kaam karta hai: user ke message ko samajhkar ek chhota JSON banata hai (action + values). Uske baad **flow engine** (humara code) decide karta hai ki aage kya karna hai — AI nahi.

Ek **intent** = ek kaam (jaise "appointment book karna"). Har intent ke andar **steps** ki ek list hoti hai. Engine steps ko upar se neeche chalata hai. Jab kisi step ko user se input chahiye, wo ruk jata hai (wait), user jawab deta hai, phir aage badhta hai.

> Yaad rakho: hum **finite set of ACTIONS** handle karte hain, infinite scenarios nahi. Isiliye har step ka ek clear kaam hota hai.

### 5 step types ek line me

| Type | Kaam |
|------|------|
| `COLLECT` | User se ek free-text value lo (naam, date, reason) |
| `SELECT` | User ko ek list do, usme se ek chunwao (doctor, time) |
| `TOOL` | Backend API call karo (doctors laao, appointment banao) |
| `CONFIRM` | Final detail dikhao, haan/na pucho |
| `RESPOND` | Bas ek message bolkar khatam karo |

---

## 2. COLLECT step — free text lena

**Kab use karo:** jab aapko user se koi aisi value chahiye jo kisi fixed list me nahi hai — reason, date, patient ka naam, phone number. User apne shabdon me batayega.

### Fields

**`type`** → `COLLECT`. Step ka type.

**`slot`** — Is value ka naam (box ka label). Baaki steps isi naam se value uthate hain.
- *Example:* `"slot": "appointmentDate"` ya `"slot": "reason"`.
- *Purpose:* jab TOOL step ko date bhejni ho to wo `appointmentDate` naam se maangega.

**`valueType`** — Value kis kism ki hai. Isse engine validate karta hai.
- Values: `STRING`, `DATE`, `TIME`, `INTEGER`, `DECIMAL`, `BOOLEAN`.
- *Kab kaunsa:* reason/naam → `STRING`, appointment din → `DATE`, samay → `TIME`, age → `INTEGER`.
- *Example:* `"valueType": "DATE"`.

**`required`** — `true`/`false`. Kya ye value zaroori hai?
- `true` → jab tak user na de, engine aage nahi badhega.
- *Zyadatar COLLECT me ye `true` hi rahega.*

**`prompt`** — Jo sawaal user ko dikhega.
- *Example:* `"prompt": "Aap kis din appointment chahte hain?"`
- Agar aapne `prompts` (neeche) de diye, to unme se ek random pick hoga aur `prompt` ignore ho jata hai.

**`prompts`** — Ek hi sawaal ke multiple variations (list). Har baar engine inme se koi ek random uthata hai, taaki baat-cheet robotic na lage.
- *Kab use karo:* jab same sawaal baar-baar aa sakta ho aur aap chahte ho natural lage. Minimum 5 variety rakhna acha rehta hai.
- *Example:*
```json
"prompts": [
  "Kis din ka appointment chahiye?",
  "Bataiye, konsi date pe aana hai?",
  "Appointment ke liye aapki pasand ki date kya hai?",
  "Kaun si tareekh aapke liye theek rahegi?",
  "Mujhe date bata dijiye, main slot dekh leta hoon."
]
```

### Poora COLLECT example
```json
{
  "id": "step-1",
  "type": "COLLECT",
  "slot": "appointmentDate",
  "valueType": "DATE",
  "required": true,
  "prompt": "Aap kis din appointment chahte hain?"
}
```

---

## 3. SELECT step — list me se chunwana

**Kab use karo:** jab answer ek fixed list me se aana chahiye — doctor, specialty, time slot. Hum options dikhate hain aur user ki baat ko un options se match karte hain (galat value accept nahi hoti).

Ye sabse powerful step hai, isliye fields thode zyada hain. UI me "Advanced" chips ke peeche chhupe rehte hain — zaroorat ho tabhi kholna.

### Core fields

**`type`** → `SELECT`.

**`mode`** — Do tarah se chalu hota hai:
- `CHOOSE` → user khud list me se chunega ("main doctor Rahul chahunga").
- `SUGGEST` → AI khud ek best option recommend karega (jaise earliest time slot).
- *Simple rule:* user ko choice deni hai → `CHOOSE`; AI ko khud pick karne dena hai → `SUGGEST`.

**`options`** — Options kahan se aa rahe hain. Ye ek chhota object hai:

| Field | Matlab |
|-------|--------|
| `source` | `TOOL` / `STEP_OUTPUT` / `CONSTANT` |
| `step` | kis pichle step ke output se list leni hai (jab `STEP_OUTPUT`) |
| `path` | us output ke andar list tak pahunchne ka raasta (dot notation) |
| `values` | seedhi inline list (sirf jab `source = CONSTANT`) |

- **`STEP_OUTPUT`** → sabse common. Pehle ek TOOL step ne doctors laaye, ab unhi ko list banao. `"step": "step-3", "path": "data"`.
- **`CONSTANT`** → chhoti fixed list jo kahin se nahi aati. `"source": "CONSTANT", "values": ["Morning", "Afternoon", "Evening"]`.
- *`path` kya hai:* agar TOOL ne `{ "data": [ ...doctors... ] }` diya, to list `data` ke andar hai, isliye `"path": "data"`. Agar list seedhi top pe hai to path khaali chhodo.

**`display`** — List me har option kaise dikhega aur kya save hoga.

| Field | Matlab |
|-------|--------|
| `labelKey` | option ke object me se kaunsa field dikhana hai (jaise `name`) |
| `valueKey` | select hone par kaunsa field save karna hai (jaise `id`) |
| `template` | custom display format `{field}` ke saath — set karoge to `labelKey` ki jagah ye dikhega |

- *Example template:* `"template": "Dr {name} — {qualification} ({experienceYears} yrs)"`.
- **Important:** template sirf dikhne ke liye hai. Match hamesha asli naam/`labelKey` pe hota hai (isiliye "Show (label)" field hamesha bharo), aur save hamesha `valueKey` hota hai.

**`saveAs`** — Jo chuna gaya uska value kis naam se save hoga. Baaki steps isi naam se uthayenge.
- *Example:* `"saveAs": "doctorId"`. Baad me CONFIRM ya TOOL isi se doctor pehchanega.
- Label alag se `__label__<saveAs>` me save hota hai, taaki CONFIRM me id ki jagah naam dikha sakein.

### Poora simple SELECT example
```json
{
  "id": "step-4",
  "type": "SELECT",
  "mode": "CHOOSE",
  "saveAs": "doctorId",
  "options": { "source": "STEP_OUTPUT", "step": "step-3", "path": "data" },
  "display": { "labelKey": "name", "valueKey": "id" }
}
```

### Advanced SELECT fields (zaroorat ho to)

**`infoFields`** — Option ke extra fields jo user puch sakta hai ("Rahul ka experience kitna hai?"). Engine sirf inhi fields se jawab deta hai — isse AI jhooth (hallucination) nahi bolta.
- *Example:* `"infoFields": ["qualification", "experienceYears", "fee"]`.
- *Purpose:* grounded Q&A — jo data hai sirf wahi batao.

**`filter`** — List ko chhaanta hai (filter). Sirf wahi options rakhta hai jinka koi field diye value se match kare.
- `field` → option ka field, `equals` → kis value se match (ek DataReference).
- *Example:* sirf us din available doctors — `{ "field": "available", "equals": { "source": "CONSTANT", "value": true } }`.

**`childrenPath`** — Jab har option ke andar ek sub-list ho (jaise har doctor ke andar time slots), to ye un sub-items ko kholkar flat list bana deta hai.
- *Example:* `"childrenPath": "slots"` → doctor ke `slots` ko alag-alag choices bana dega.
- *Simple:* "Show sub-list" toggle isi ko ON karta hai.

**`recommendation`** — Sirf `SUGGEST` mode ke liye. AI kis cheez ke basis pe best pick kare.
- `basedOn` → ek list, jaise `["earliest"]` (sabse jaldi wala slot suggest karo).

### Khali list handle karna (bahut important)

Agar list khaali aa gayi (us din koi doctor available nahi), to user ko dead-end pe mat chhodo:

**`emptyMessage`** — Jo message dikhana hai. *Example:* `"Us din koi doctor free nahi hai, doosri date try karein?"`

**`onEmptyGoTo`** — Kis step pe wapas jump karna hai. *Example:* `"onEmptyGoTo": "step-1"` (date wapas pucho). Engine us step ka purana jawab clear karke wahan laut jata hai.

---

## 4. TOOL step — backend API call

**Kab use karo:** jab data laana ho ya kuch save karna ho — available doctors list, appointment create. Ye step user se baat nahi karta, bas API chalata hai.

### Fields

**`type`** → `TOOL`.

**`tool`** — Kaunsa registered tool chalana hai. Ye naam Tools page pe banaye tools se match karta hai.
- *Example:* `"tool": "find_available_doctors"`.

**`inputs`** — Tool ko kya values bhejni hain. Har input ek **DataReference** hota hai — yaani value kahan se laani hai:

| `source` | Matlab |
|----------|--------|
| `SLOT` | kisi pichle COLLECT/SELECT ki saved value se (`key` = us slot ka naam) |
| `STEP_OUTPUT` | kisi pichle TOOL ke output se (`step` + `key`) |
| `CONSTANT` | fixed value seedhi yahin likhi (`value`) |

- *Example:*
```json
"inputs": {
  "specialtyId": { "source": "SLOT", "key": "specialtyId" },
  "date":        { "source": "SLOT", "key": "appointmentDate" }
}
```

**`requiresConfirmation`** — `true` ho to API chalane se pehle user se confirm karega. Jo cheez data badalti hai (appointment create, cancel) usme `true` rakho; sirf data padhne wale (list laana) me `false`.

> TOOL ke output me se list nikaalne ke liye aage SELECT `options.path` use hota hai (aksar `"data"`). Matlab TOOL ne `{ "data": [...] }` diya, SELECT ne `path: "data"` se list uthayi.

### Poora TOOL example
```json
{
  "id": "step-3",
  "type": "TOOL",
  "tool": "find_available_doctors",
  "requiresConfirmation": false,
  "inputs": {
    "specialtyId": { "source": "SLOT", "key": "specialtyId" },
    "date":        { "source": "SLOT", "key": "appointmentDate" }
  }
}
```

---

## 5. CONFIRM step — final haan/na

**Kab use karo:** kuch irreversible (appointment book) karne se theek pehle. Saari detail dikhao, user "haan" bole tabhi aage.

### Fields

**`type`** → `CONFIRM`.

**`message`** — Confirm karne ka sawaal. *Example:* `"Kya main ye appointment confirm kar doon?"`

**`summary`** — Detail ki list jo dikhani hai. Har line me saved values dikha sakte ho `{slot}` ke style me.
- *Example:*
```json
"summary": [
  "Doctor: {__label__doctorId}",
  "Date: {appointmentDate}",
  "Time: {__label__timeSlot}"
]
```
- Yahan `__label__doctorId` se id ki jagah doctor ka naam dikhta hai (yaad karo SELECT ne label alag save kiya tha).

---

## 6. RESPOND step — bas bolkar khatam

**Kab use karo:** jab bas ek message dena ho — success confirmation, ya koi info. Koi input nahi, koi API nahi.

### Fields

**`type`** → `RESPOND`.

**`message`** — Jo bolkar flow khatam karna hai.
- *Example:* `"message": "Aapka appointment book ho gaya hai. Dhanyavaad!"`

---

## 7. Field cheat-sheet (jaldi reference)

| Field | Step | Ek line me |
|-------|------|------------|
| `id` | sab | step ki unique pehchaan (auto `step-1`, `step-2`...) |
| `type` | sab | COLLECT / SELECT / TOOL / CONFIRM / RESPOND |
| `slot` | COLLECT | value ka naam |
| `valueType` | COLLECT | STRING/DATE/TIME/INTEGER/DECIMAL/BOOLEAN |
| `required` | COLLECT | zaroori hai ya nahi |
| `prompt` | COLLECT | sawaal ka text |
| `prompts` | COLLECT | sawaal ke multiple random variants |
| `mode` | SELECT | CHOOSE (user) / SUGGEST (AI) |
| `options` | SELECT | list kahan se (source/step/path/values) |
| `display` | SELECT | labelKey / valueKey / template |
| `saveAs` | SELECT | chuni value kis naam se save |
| `infoFields` | SELECT | grounded Q&A ke extra fields |
| `filter` | SELECT | list chhaanna (field + equals) |
| `childrenPath` | SELECT | sub-list ko flat karna |
| `recommendation` | SELECT | SUGGEST ka basedOn |
| `emptyMessage` | SELECT | khali list ka message |
| `onEmptyGoTo` | SELECT | khali hone par kis step pe jump |
| `tool` | TOOL | kaunsa API |
| `inputs` | TOOL | API inputs (DataReference) |
| `requiresConfirmation` | TOOL | API se pehle confirm |
| `message` | CONFIRM/RESPOND | dikhne wala text |
| `summary` | CONFIRM | detail lines |

---

## 8. Ek chhota mental flow (appointment booking)

1. `COLLECT` → specialty ya reason lo
2. `TOOL` → `find_available_doctors` chalao
3. `SELECT` → doctor chunwao (khali ho to date pe wapas)
4. `SELECT` → time slot chunwao
5. `CONFIRM` → sab dikhao, haan pucho
6. `TOOL` → `book_appointment` (requiresConfirmation = true)
7. `RESPOND` → "Ho gaya, dhanyavaad!"

Bas itna yaad rahe to aap naya flow design kar sakte ho. Jo bhool jao, is page pe wapas aao ya **Download** karke rakho.
