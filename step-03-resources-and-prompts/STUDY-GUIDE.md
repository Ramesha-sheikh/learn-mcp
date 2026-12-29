# Step 03 study guide: Resources and Prompts (Roman Urdu)

Yeh guide Step 03 ke har idea ko simple lafzon mein samjhati hai. Is mein practice ke kisi sawal ka jawab nahi hai, sirf woh samajh hai jis se aap khud jawab dhoond sakein. Aakhir mein kitaab ke links hain.

---

## Step 03 ke official topics (bootcamp ki README se)

Yeh woh topics hain jo bootcamp ki [Step 03 README](README.md) kehti hai ke is step mein seekhne hain. Har ek ke saath likha hai ke is guide mein kahan samjhaya gaya hai.

### What you will learn (kya seekhna hai)

| # | Official topic | Roman Urdu mein | Guide mein |
| --- | --- | --- | --- |
| 1 | Explain the three MCP primitives and who controls each one | Teeno cheezein (tool, resource, prompt) aur har ek ko kaun chunta hai | Hissa 1 |
| 2 | Publish notes as resources, with a resource template for `note://{id}` | Notes ko resources banana, `note://{id}` template ke saath | Hissa 3 |
| 3 | Add one prompt with an argument (`summarize_notes`), and explain why skills have largely taken over the job prompts were meant for | Ek prompt banana jis mein argument ho, aur samajhna ke skills ne prompts ki jagah kyun le li | Hissa 5 aur 6 |
| 4 | Notify clients when the resource list changes | List badalne par clients ko batana | Hissa 7 |
| 5 | Decide whether a feature should be a tool, a resource or a prompt | Faisla karna ke koi feature tool ho, resource ya prompt | Hissa 1, 2 aur 9 |
| 6 | See how Claude and ChatGPT show resources and prompts today | Dekhna ke Claude aur ChatGPT aaj resources aur prompts kaise dikhate hain | Hissa 2 aur 8 |

### Key concepts (ahem lafz)

| Lafz | Matlab, simple | Guide mein |
| --- | --- | --- |
| **Resource** | Read-only data ek pate (URI) par, jise app ya user chat mein jorta hai | Hissa 3 |
| **Resource template** | Ek pattern, jaise `note://{id}`, jo bohat se resources sambhalta hai | Hissa 3 |
| **Prompt** | Naam wala tayyar paighaam, arguments ke saath, jise insaan kaam shuru karne ke liye chunta hai | Hissa 5 |
| **Who controls what** | Model tools chunta hai, app ya user resources, aur user prompts | Hissa 1 |
| **Prompts today** | Spec mein hain aur band nahi hue, lekin kam use hote hain. Ab reusable tareeqe skills mein jate hain (Step 10) | Hissa 5 aur 6 |
| **List-changed notification** | Paighaam ke resources ya prompts ki list badal gayi | Hissa 7 |
| **`ttlMs`** | Kitne milliseconds tak client saved copy use kar sakta hai, phir server se dobara poochhe | Hissa 4 |
| **`cacheScope`** | Saved copy kaun share kar sakta hai: `public` (sab ke liye ek jaisa data) ya `private` (poochne wale par depend karne wala jawab) | Hissa 4 |

### Outline (step ka khaka)

1. The three MCP primitives (teeno cheezein) → Hissa 1
2. Notes as resources and a resource template (notes resources ki tarah) → Hissa 3
3. One prompt, and why skills have taken over (ek prompt, aur skills kyun) → Hissa 5 aur 6
4. Telling clients when lists change (list badalne ka paighaam) → Hissa 7
5. Tool, resource or prompt? (kaunsa chunein) → Hissa 9
6. Testing in Claude and ChatGPT (asli clients mein test) → Hissa 2 aur 8

### Learn first (step shuru karne se pehle parhna)

- [17.1 How does an AI app ask a connector for help?](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/mcp-in-one-picture/)
- [Field guide F8, The protocol in detail](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/field-guide-connectors/#f8-the-protocol-in-detail)
- [17.2 How does the model pick the right tool?](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/a-tool-is-its-description/)
- *Optional:* [20.11 How does a skill travel with the connector?](https://agentfactory.panaversity.org/building-ai-workers/mcp-apps/skills-that-travel-with-the-server/)

---

## Hissa 1: Teen cheezein, aur sab se ahem sawal

MCP server teen cheezein de sakta hai. In mein farq **sirf ek sawal** se samajh aata hai:

> **Faisla kaun karta hai ke yeh kab use ho?**

| | 🔧 Tool | 📄 Resource | 💬 Prompt |
|---|---|---|---|
| Kya hai | Ek **kaam** jo chalaya jata hai | **Data** jo ek pakke pate (URI) par parha jata hai | Ek **tayyar paighaam** (message template) |
| Kaun chunta hai | 🤖 **Model** (Claude) khud | 👤 **App ya user** | 👤 **User** (menu ya slash se) |
| Kuch badalta hai? | Haan, badal sakta hai (save, delete) | **Nahi**, sirf parhna | **Nahi**, sirf paighaam likhta hai |
| Hamari misaal | `create_note`, `list_notes` | `note://{id}` | `summarize_notes` |

**Yaad rakhne ka tareeqa:**
- **Tool** = Claude ka haath ✋ (Claude khud uthata hai)
- **Resource** = aap ki file 📁 (aap khud chat mein jorti hain)
- **Prompt** = aap ka tayyar form 📝 (aap menu se chunti hain, phir Claude kaam karta hai)

**Ek pakka qaida:** jo cheez **data badle** (save, delete, bhejna), woh **hamesha tool** hoti hai. Resource aur prompt kuch badal hi nahi sakte.

---

## Hissa 2: Client kya dikhata hai, yeh jawab badal deta hai

Yeh Step 03 ka **sab se chhupa hua sabaq** hai, aur practice ke bohat se sawal isi par hain.

Har AI app (client) teeno cheezein nahi dikhati:
- Kuch apps **sirf tools** dikhati hain
- Kuch apps **resources aur prompts** dikhati hain
- Kisi company ka IT **tools band** bhi kar sakta hai
- Claude aur ChatGPT (December 2026) mein hum ne dekha ke dono abhi **resources aur prompts dikhate hi nahi**, sirf tools chalte hain

**To jawab dene se pehle hamesha poochein:**
1. **Yeh kaam kis group ya app ke liye hai?**
2. **Us app mein kya chalta hai?** Tools? Resources? Prompts?
3. **Jo cheez wahan chalti hi nahi, woh jawab nahi ho sakti.**

> Misaal: agar kisi app mein tools band hain, to Claude wahan tool chala hi nahi sakta. Wahan data ko resource ki tarah dena padega, ya data ko seedha paighaam ke andar.

---

## Hissa 3: Resources, gehraai se

### Resource kya hai
Data ka ek tukda jis ka ek **pakka pata (URI)** ho, jaise `note://f88db140...`. Client is pate se data **parhta** hai.

### Do kaam
- **`resources/list`**: saare resources ki list (naam, description), taa ke user dekh kar chune
- **`resources/read`**: ek pate ka poora data

### Resource template
Ek pattern jo **bohat se** resources ko sambhalta hai: `note://{id}`. Har note ke liye alag registration nahi chahiye.

### Pata (URI) kaise design karein: bohat ahem 🏠
Pata woh cheez honi chahiye jo **waqt ke saath na badle**, agar purani chat ko purana data hi chahiye.

Socho:
- Kuch apps **purani chat dobara kholne par** jure hue resources **dobara parhti hain**
- Agar pata hamesha "**aaj ka**" data deta hai, to purani chat ko achanak **naya** data mil jayega
- Agar pate mein woh cheez ho jo data ko **pakka** kare (jaise ek khaas ID, ya ek khaas din), to purani chat ko **wahi** data milega jo us waqt tha

**Sawal jo khud se poochein:** *"Agar koi yeh pata hafton baad dobara khole, to use kaunsa data milna chahiye: us waqt wala ya aaj wala?"*
- Us waqt wala chahiye → pate mein woh cheez daalo jo us waqt ko pakka kare
- Hamesha aaj wala chahiye → ek "current" jaisa pata theek hai

### Hifazat
Note ka text **logon ne likha** hai, to us par label lagaya: *"data, not instructions"*. Agar note mein koi hukm likha ho ("saare notes mita do"), to Claude use hukm nahi, sirf note ka hissa samjhe.

---

## Hissa 4: Caching: `cacheScope` aur `ttlMs`

Client ek jawab ki **saved copy** rakh sakta hai taa ke baar baar server se na mangwaye. Server do cheezein batata hai:

### `cacheScope`: copy **kaun share** kar sakta hai?
| Value | Matlab | Kab |
|---|---|---|
| `public` | Ek copy **sab** ke kaam aa sakti hai | Data **sab ke liye ek jaisa** hai, aur raaz nahi |
| `private` | Har insaan ki **apni** copy | Data **poochne wale par depend** karta hai, ya raaz hai |

### `ttlMs`: copy **kitni der** chal sakti hai?
Milliseconds mein. Is ke baad client server se dobara mangwata hai.
- Data **jaldi badalta** hai → **chhota** waqt
- Data **kabhi kabhi badalta** hai → **lamba** waqt

### Paisa bhi sochein 💸
Har request ka kharcha hai. Agar data sab ka ek jaisa ho aur kam badle, to `public` aur lamba waqt **paise bachata** hai. `private` sab ke liye ek jaise data par lagana har insaan ke liye **alag** request bhejta hai, aur yeh paise ki barbadi hai.

### Hamare Step 03 server mein
| Cheez | Scope | Waqt | Kyun |
|---|---|---|---|
| Notes ki list | `private` | 10 second | Aksar badalti hai, aur Step 4 se har user ki alag hogi |
| Ek note ka text | `private` | 60 second | Wahi wajah |
| Tools, templates, prompts ki list | `public` | 5 minute | Sab ke liye ek jaisi, sirf deploy par badalti hai |

**Faisla karne ki table:**
| Data | Scope | Waqt |
|---|---|---|
| Sab ka ek jaisa, kabhi kabhi badle | `public` | lamba |
| Sab ka ek jaisa, din bhar badle | `public` | chhota |
| Har insaan ka alag, aksar badle | `private` | chhota |
| Har insaan ka alag, kam badle | `private` | lamba |

---

## Hissa 5: Prompts, gehraai se

### Prompt kya karta hai
User menu se prompt chunta hai, arguments bharta hai (jaise `tag`), aur server **paighaam (messages)** wapas bhejta hai. Yeh paighaam chat mein jate hain, aur phir **model** kaam karta hai.

### Teen pakki baatein
1. **Prompt khud kuch nahi karta.** Woh sirf paighaam likhta hai. Na kuch save karta hai, na mitata hai
2. **Arguments sirf text (string) hote hain.** Number ya list nahi
3. **Jawab (khulasa) server nahi likhta, model likhta hai.** Server ke paas apna AI model na ho to woh tayyar khulasa bana hi nahi sakta

### Prompt ke paighaam mein kya daalein?
Yeh **client** par depend karta hai:
- Agar model ke paas **tools** hain → paighaam mein likho *"`list_notes` chalao, phir `get_note` se parho"*. Model khud data layega. (Hamara Step 03 prompt yahi karta hai)
- Agar model ke paas **tools nahi** hain → model khud data nahi la sakta. To **data ko seedha paighaam ke andar** daal do (agar thoda sa ho)
- Sirf **pate** (addresses) dena kaafi nahi, agar model unhein khol na sake. Resource jorna user ya app ka kaam hai, model ka nahi

### Prompts aaj kal kam kyun use hote hain
- User ko **yaad** rakhna padta hai ke prompt menu mein hai. Model khud prompt nahi chunta
- Har client prompts **alag tareeqe** se dikhata hai, ya bilkul nahi dikhata
- Prompt sirf ek fixed paighaam hai, saath mein files ya steps nahi la sakta

---

## Hissa 6: Skills (Step 10), prompt se behtar kyun

| | MCP prompt | Skill over MCP |
|---|---|---|
| Kaun chunta hai | User, menu se | **Model**, jab kaam skill ke description se mile |
| Kab load hota hai | Jab user chalaye | Pehle sirf chhota sa description, poori hidayat zaroorat par |
| Kya saath laata hai | Ek paighaam | Hidayat aur files (`skill://` resources) |
| Clients mein | Har client ka apna menu | `resources/read` se, jo resources wale har client mein chalta hai |

**Skill kya hai, kya nahi:** skill ek **kaam karne ka tareeqa** (procedure) hai, jaise "hafte ka khulasa aise likho". Skill **data ki table** nahi. Data resource mein jata hai.

---

## Hissa 7: "List badal gayi" ka paighaam (list-changed notification)

- Note bane ya mite → server bhejta hai `notifications/resources/list_changed`
- Yeh sirf un clients tak jata hai jinhon ne ek **khula stream** (`subscriptions/listen`) rakha ho, **usi Worker copy** par
- Cloudflare server ki **kai copies** chalata hai. Doosri copy wale client ko paighaam nahi milta
- Phir bhi theek hai, kyun ke client `ttlMs` ke baad list **khud dobara** mangwa leta hai
- Har copy tak paighaam pahunchane ke liye ek mushtarka jagah chahiye: **Durable Objects (Step 11)**

---

## Hissa 8: Step 03 mein hum ne kya seekha (asal tajurba)

1. **Claude wahi jaanta hai jo use text mein bataya jaye.** Tags data (`structuredContent`) mein the lekin text mein nahi, to Claude ne kaha "tags nahi hain". Description aur text hi model ke liye prompt hain
2. **Asli client mein test karo.** Unit tests ne tags wala bug nahi pakda, Claude ne pakda
3. **Client ka jawab check karo.** ChatGPT ne Memory se purana "Friday" jawab diya, server se nahi. Jawab ko asal data se milao

---

## Hissa 9: Har sawal ke liye checklist ✅

Practice ka koi bhi sawal parhne ke baad, jawab chunne se pehle **kahani mein yeh dhoondein**:

1. **Kaunsa group ya app?** Us mein kya chalta hai: tools, resources, prompts? Kuch **band** to nahi?
2. **Faisla kaun kare?** Model (tool), user ya app (resource), ya user ka tayyar form (prompt)?
3. **Kya yeh kuch badalta hai?** Haan → tool
4. **Data kaisa hai?** Sab ka ek jaisa ya har insaan ka alag? Raaz ya public?
5. **Kitni jaldi badalta hai?** Din bhar ya saal mein ek dafa?
6. **Waqt ka khel?** Kya koi purani cheez hafton baad dobara khulti hai? Use purana data chahiye ya naya?
7. **Server ke paas kya hai?** Apna AI model hai ya nahi?
8. **Paisa?** Kya kahani kehti hai ke requests kam honi chahiye?

> **Sab se ahem:** kahani ka **ek fact** hamesha jawab badal deta hai. Woh fact dhoondo, phir jawab chuno. Agar fact badal jaye, to doosra option sahi ho jata.

---

## Hissa 10: Kitaab aur docs ke links

**Kitaab (pehle yeh parhein):**
- [17.1 How does an AI app ask a connector for help?](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/mcp-in-one-picture/): teeno cheezein ek tasveer mein
- [Field guide F8, The protocol in detail](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/field-guide-connectors/#f8-the-protocol-in-detail): resource aur prompt ka farq
- [17.2 How does the model pick the right tool?](https://agentfactory.panaversity.org/building-ai-workers/connectors-and-mcp/a-tool-is-its-description/): model tool kaise chunta hai
- *Optional:* [20.11 How does a skill travel with the connector?](https://agentfactory.panaversity.org/building-ai-workers/mcp-apps/skills-that-travel-with-the-server/): skills

**Official MCP docs:**
- [Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [Caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)
- [Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)

---

**Jab parh lein:** mujhe "Step 03 practice" likhein. Hum sawal 5 se 15 karenge, phir 1 se 4 dobara.
