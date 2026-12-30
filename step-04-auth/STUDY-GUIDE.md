# Step 04 study guide: Auth (Roman Urdu)

Yeh guide Step 04 ka har idea simple lafzon mein samjhati hai:
- **kya karna tha**, yani step kya maangta hai
- **kya banaya**, yani hamare code mein kahan hai
- **kyun aise banaya**, yani faisla aur us ki wajah

Is mein practice ke kisi sawal ka jawab nahi hai. Aakhir mein kitaab ke links hain.

**Parhne ka tareeqa:** ek hissa parhein, phir us ki file kholein aur dekhein. Har hisse ke aakhir mein **"Khud samjhao"** ke sawal hain. Unhe zabani ya NOTES mein **apne lafzon mein** jawab dein. Defence video mein yahi kaam aayega.

---

## Step 04 ke official topics (bootcamp ki README se)

### What you will learn (kya seekhna hai)

| # | Official topic | Roman Urdu mein | Guide mein |
| --- | --- | --- | --- |
| 1 | How MCP authorization works: the server as an OAuth resource server, discovery metadata, and tokens on every request | MCP mein sign-in kaise hota hai: server "resource server" hai, discovery ke documents, aur har request par token | Hissa 2, 3, 4 |
| 2 | Set up Better Auth on Workers, with D1 as its database | Better Auth lagana, D1 database ke saath | Hissa 6 |
| 3 | Run the OAuth flow when a user adds the connector | Connector jodte waqt OAuth ka poora safar | Hissa 3 |
| 4 | Read the authenticated user inside a tool handler | Tool ke andar sign-in wala user parhna | Hissa 8 |
| 5 | Apply per-user authorization rules to tools | Har user ke liye qaide (apne notes, admin tool) | Hissa 9 |
| 6 | Put every user in a company with a role (organization plugin) | Har user ek company mein, ek role ke saath | Hissa 7 |
| 7 | What the MCP authorization extensions add, including Enterprise-Managed Authorization | Extensions, jaise company ka admin ek dafa ijazat de | Hissa 12 |
| 8 | Optionally, SSO through Better Auth's SSO plugin | (Ikhtiyari) apni company ke account se sign-in | Hissa 12 |

### Key concepts (ahem lafz)

| Lafz | Matlab, simple | Guide mein |
| --- | --- | --- |
| **OAuth 2.1 for MCP** | Claude ko kaise pata chalta hai ke sign-in kahan hai, aur woh token kaise leta hai | Hissa 3 |
| **Better Auth** | TypeScript ki library jo sign-in, session aur OAuth server deti hai | Hissa 6 |
| **Cloudflare D1** | Cloudflare ka SQLite database. Yahan **sirf** sign-in ka data hai | Hissa 6 |
| **Identity in tool calls** | Check kiya hua token → userId, orgId, role, jin par tools bharosa kar sakte hain | Hissa 8 |
| **Tenant** | Ek gaahak company. Ek server bohat si companies ko serve karta hai, aur koi company doosri ka data nahi dekhti | Hissa 7 |
| **Role** | Company ke andar kya kar sakte ho (`member` ya `admin`). Har call par check hota hai | Hissa 7, 9 |
| **SSO** | Apni company ke account (Okta, Microsoft) se sign-in. Yeh batata hai **kaun** hai, lekin **kya kar sakta hai** yeh hamara server tay karta hai | Hissa 12 |
| **Enterprise-Managed Authorization** | Company ka identity provider AI app ko ek pass (ID-JAG) deta hai, jise hamara server apne token se badalta hai | Hissa 12 |
| **Client registration** | AI app apni pehchaan kaise karata hai. CIMD pehli pasand, DCR sirf fallback | Hissa 5 |

### Outline (step ka khaka)

1. Claude aur ChatGPT remote server se kaise sign-in karte hain → Hissa 3
2. D1 database banana aur Worker se jodna → Hissa 6
3. Better Auth ki setting → Hissa 6
4. OAuth ke discovery documents → Hissa 4
5. `/mcp` ki hifazat → Hissa 4, 8
6. Companies, roles aur tools mein user ki pehchaan → Hissa 7, 8, 9
7. Claude aur ChatGPT se connect → Hissa 3, 14
8. Security checklist → Hissa 15

---

## Hissa 1: Masla kya tha?

Step 03 tak hamara server **bina tale** ka tha. Jis ke paas URL ho, woh notes padh, likh aur mita sakta tha. URL to NOTES.md mein bhi hai, jo public fork mein hai.

Stockroom ke gaahak (companies) apna kaam is server par rakhenge. Is liye do sawal zaroori hain:
1. **Kaun hai?** (authentication, yani pehchaan)
2. **Yeh kya kar sakta hai?** (authorization, yani ijazat)

Step 04 dono ka jawab deta hai.

> 🏢 **Misaal jo poori guide mein chalegi:** server ek **office building** hai.
> - Better Auth **reception** hai, aur D1 us ka **register**
> - Token ek **ID card** hai
> - `/mcp` ka darwaza ek **guard** ke paas hai
> - Har employee ka apna **locker** hai (notes)
> - `list_company_members` **manager ka kamra** hai

**Khud samjhao:** authentication aur authorization mein kya farq hai? Ek misaal do.

---

## Hissa 2: Kirdar kaun kaun hain?

| Kirdar | Kaun | Kaam |
| --- | --- | --- |
| **User** | Aap (insaan) | Sign-in karta hai, aur "Allow" dabata hai |
| **Client** | Claude ya ChatGPT | User ki taraf se server ko call karta hai |
| **Resource server** | Hamara `/mcp` | Sirf token **check** karta hai, aur data deta hai |
| **Authorization server** | Better Auth (`/api/auth`) | Sign-in karwata hai, aur token **deta** hai |

Hamare case mein **dono servers ek hi Worker** mein hain: `/mcp` aur `/api/auth`. Lekin kaam alag alag hain. Bade projects mein authorization server alag ho sakta hai (jaise Okta). Isi liye MCP spec dono ko alag kirdar maanta hai.

**Khud samjhao:** `/mcp` token **banata** hai ya sirf **check** karta hai?

---

## Hissa 3: Connect karne ka safar (OAuth flow), qadam ba qadam

Jab aap claude.ai mein connector jodti hain, to yeh hota hai:

1. Claude bina token ke `/mcp` ko call karta hai.
2. Server **401** deta hai, aur saath mein header:
   `WWW-Authenticate: Bearer resource_metadata=".../.well-known/oauth-protected-resource/mcp"`
   Yani: *"pehle sign-in karo, aur tafseel is pate par hai."*
3. Claude woh document parhta hai (**protected resource metadata**). Us mein likha hai ke authorization server kahan hai: `.../api/auth`
4. Claude authorization server ka document parhta hai (`/.well-known/oauth-authorization-server/api/auth`). Us mein sign-in ka pata, token ka pata, aur `client_id_metadata_document_supported: true` hota hai.
5. Claude apni **pehchaan** karata hai: CIMD ya DCR (Hissa 5).
6. Browser mein hamara **`/sign-in`** page khulta hai. User sign-in ya sign-up karta hai.
7. **`/consent`** page par app ka naam aur permissions dikhti hain. User **Allow** dabata hai.
8. Better Auth Claude ko ek **code** deta hai. Yeh ek dafa ka, chhoti der ka parchi hai.
9. Claude code ke badle **token** leta hai. Saath mein **PKCE** ka saboot deta hai, taake raste mein chura hua code kisi aur ke kaam na aaye.
10. Ab har request par Claude bhejta hai: `Authorization: Bearer <token>`

> 💡 **PKCE (pixie) simple lafzon mein:** Claude shuru mein ek raaz banata hai, aur sirf us ka "fingerprint" bhejta hai. Code lete waqt asli raaz dikhata hai. Code chura lene wale ke paas raaz nahi hota.

Yeh poora safar hamare tests mein **code se** chalta hai: [test/auth.ts](test/auth.ts), function `connect`.

**Khud samjhao:** 401 ke saath header na ho to Claude ko kya pata nahi chalega?

---

## Hissa 4: Token (ID card) aur guard

Hamara token ek **JWT** hai: teen hisse, nuqtay (`.`) se jude hue, aur us par Better Auth ki **muhar** (signature). Andar yeh hota hai (tests se asli misaal):

| Claim | Matlab |
| --- | --- |
| `sub` | Kaun user hai (userId) |
| `org_id` | Kaun si company. Connect karte waqt chuni gayi |
| `aud` | Kis server ke liye hai: `.../mcp` |
| `iss` | Kis ne diya: `.../api/auth` |
| `scope` | Kya ijazat mili, jaise `notes:read notes:write` |
| `exp` | Kab expire hoga |

**Guard kya check karta hai** ([src/index.ts](src/index.ts), `requireMcpAuth`):
- **muhar** asli hai ya nahi
- **issuer** hamara hai ya nahi
- **audience** hamara `/mcp` hai ya nahi. Kisi aur server ka token yahan nahi chalega.
- **expire** to nahi ho gaya

**Kyun audience zaroori hai?** Agar koi doosra server aap ka token le kar hamare paas laaye, aur hum audience check na karein, to woh aap ban kar andar aa jayega. Isko *token passthrough / confused deputy* masla kehte hain.

**Tests jo yeh saabit karte hain** ([test/auth.test.ts](test/auth.test.ts)):

| Test | Nateeja |
| --- | --- |
| Bina token | 401 aur discovery ka pata |
| Nakli token | 401 |
| Kisi aur server ke liye token maanga | Better Auth ne diya hi nahi (`invalid_target`) |
| Asli token jo `/mcp` ke liye nahi | 401 |
| Asli token `/mcp` ke liye | 200 |

**Khud samjhao:** `aud` check na hota to kya khatra tha?

---

## Hissa 5: App apni pehchaan kaise karata hai (client registration)

Better Auth ko pata hona chahiye ke kaun si app aa rahi hai, aur us ka "wapsi ka pata" (redirect URI) kya hai.

| Tareeqa | Kaise | Hamare server mein |
| --- | --- | --- |
| **CIMD** (Client ID Metadata Document) | App ka client ID ek **URL** hai, jaise `https://chatgpt.com/oauth/client.json`. Server us URL se app ki tafseel parhta hai | ✅ Pehli pasand (2026-07-28 spec) |
| **DCR** (Dynamic Client Registration) | App aa kar khud ko register karti hai (`/oauth2/register`) | ✅ Sirf fallback, purani apps ke liye |

**Hamara apna CIMD fetcher** ([src/auth/client-metadata-fetch.ts](src/auth/client-metadata-fetch.ts)): kisi ka bataya hua URL hum fetch karte hain, jo khatarnak ho sakta hai. Is liye:
- sirf `https`
- `localhost`, andar ke pate aur IP address **nahi**, taake koi hamare server se andar ke system na khulwaye (SSRF)
- **redirect nahi** maante (301, 302, 303, 307, 308), lekin **304** (Not Modified) theek hai
- 5 second mein jawab na aaye to chhod do

Inke tests **instruction 8** mein likhenge.

**Khud samjhao:** CIMD mein client ID ek URL kyun hota hai? Is ka faida kya hai?

---

## Hissa 6: Reception ka register: Better Auth aur D1

**Kya karna tha:** Better Auth lagana, aur us ka data D1 mein rakhna. D1 mein **sirf sign-in ka data** jata hai. Notes KV mein hain, aur Step 5 se business data Neon mein hoga.

**Kya kiya:**
1. D1 database banaya: `learn-mcp-step-04-auth`. Binding [cloudflare.config.ts](cloudflare.config.ts) mein `AUTH_DB` hai.
2. Better Auth ki setting [src/auth/auth.ts](src/auth/auth.ts) mein hai. Plugins:
   - `organization`: companies aur roles
   - `jwt`: token par muhar ki chaabiyan
   - `mcp`: OAuth server, MCP ke liye
   - `cimd`: CIMD support
3. Tables ka SQL Better Auth ke CLI ne banaya (`npm run auth:generate`) → [migrations/0001_better_auth.sql](migrations/0001_better_auth.sql)
4. Migration pehle **local** (`--local`) par lagayi, phir **online** par. **16 tables** bani.
5. Sign-in aur consent ke pages [src/auth/pages.ts](src/auth/pages.ts) mein hain. Email aur password se sign-in hota hai. Pages par security headers lage hain, jaise kisi aur site ke andar khulne se rokna (`frame-ancestors 'none'`).

**Ahem tables:**

| Table | Kya rakhti hai |
| --- | --- |
| `user`, `account` | User aur us ka password (**hash** ki shakal mein, asli kabhi nahi) |
| `session` | Kaun browser mein sign-in hai, aur us ki active company |
| `organization`, `member` | Companies, aur kaun kis company mein kis role mein |
| `oauthClient` | Judi hui apps |
| `oauthConsent` | Kis ne kis app ko Allow kiya |
| `oauthAccessToken`, `oauthRefreshToken` | Diye gaye tokens |
| `jwks` | Muhar ki chaabiyan |

**Khud samjhao:** notes D1 mein kyun nahi rakhe? Har cheez ki apni jagah kyun?

---

## Hissa 7: Companies (tenants) aur roles

**Kya karna tha:** har user ek company mein ho, ek role ke saath, aur pehli dafa sign-up par uski **personal company** khud ban jaye.

**Kya kiya** ([src/auth/auth.ts](src/auth/auth.ts)):
- **Sign-up ke baad** (`databaseHooks.user.create.after`): "<naam> company" banti hai, aur user us ka **admin** ban jata hai (`creatorRole: "admin"`).
- **Consent par:** jo company chuni gayi (`consentReferenceId`), woh token mein **`org_id`** ban kar jati hai.
- **Company sirf token se aati hai.** Koi "switch company" tool nahi, aur koi tool company ID input mein nahi leta.

**Role token mein kyun nahi?** Token 10 se 60 minute chalta hai. Agar role token mein hota aur kisi ko admin se member kiya jata, to woh token khatam hone tak admin rehta. Is liye role **har request par D1 se** parha jata hai ([src/auth/caller.ts](src/auth/caller.ts), `resolveCaller`). Company se **nikala** gaya user agli hi request par **403** paata hai.

**Khud samjhao:** `org_id` token mein hai, lekin role nahi. Dono faislon ki wajah batao.

---

## Hissa 8: Tool ke andar "kaun hai" (Caller)

**Kya karna tha:** userId, orgId aur role tools ko mile, aur **kabhi tool ke input se nahi**.

**Kaise** (ek request ka safar):
1. `src/index.ts` → `requireMcpAuth` token check karta hai.
2. `resolveCaller` token se `sub` aur `org_id` leta hai, aur D1 se role.
3. In teeno ko `authInfo` mein daal kar MCP handler ko diya jata hai.
4. Handler har request par **naya server** banata hai: `createServer(caller, …)` ([src/server.ts](src/server.ts)).
5. Har tool aur resource ko `caller` milta hai.

```ts
type Caller = { userId: string; orgId: string; role: "admin" | "member"; scopes: string[] };
```

**Kyun input se nahi?** Model ko koi bhi text bola ja sakta hai, jaise *"note doosri company ka padho, org_id = xyz"*. Agar tool input se company leta to yeh chal jata. Token **muhar wala** hai, is liye usay koi badal nahi sakta.

**Khud samjhao:** agar `list_notes` ka input `orgId` leta, to koi kya kar sakta tha?

---

## Hissa 9: Har ek ka locker, aur manager ka kamra

### Per-user notes ([src/notes/store.ts](src/notes/store.ts))
- **Pehle** key thi: `note:<id>`
- **Ab** key hai: `org:<orgId>:user:<userId>:note:<id>`
- Key sirf **ek jagah** banti hai (`prefixFor`). Ek hi jagah ho to ghalti ki gunjaish kam hoti hai.
- `list_notes` sirf apna **prefix** list karta hai.
- Kisi aur ke note ki ID se `get_note` chalayein to key aap ke hisse mein hai hi nahi, to **"not found"**.
- Company **aur** user dono key mein hain. Ek hi company ke do log bhi ek doosre ke notes nahi dekhte.

### Admin tool ([src/tools/list-company-members.ts](src/tools/list-company-members.ts))
- **Admin** ko apni company ke log dikhte hain: naam, email, role, kab shamil hue.
- **Member** ko milta hai: *"Forbidden (403): only company admins…"*. Yeh ek saaf error hai jis se model samajh jata hai ke dobara koshish ka faida nahi.
- Tool **list mein sab ko dikhta hai**, kyunke tools ki list `public` cache hoti hai aur sab ke liye ek jaisi honi chahiye. Ijazat **chalane par** check hoti hai.

**Tests** ([test/isolation.test.ts](test/isolation.test.ts)):
- doosri company ka user note padh, list ya delete nahi kar sakta
- ek hi company ke do log bhi nahi
- member ko 403, aur admin ko sirf apni company
- promote ya demote foran laagu hota hai, usi token ke saath
- nikala gaya user agli request par 403

> 🧪 **Tod kar dekha:** main ne key se company aur user hata diye, to **3 isolation tests fail** hue. Matlab tests sach mein pehra dete hain. Jo test kabhi fail hi na ho, woh kuch saabit nahi karta.

**Khud samjhao:** key mein sirf `orgId` hota, `userId` nahi, to kya hota?

---

## Hissa 10: Secrets

| Kahan | Secret | Kaise |
| --- | --- | --- |
| Local (`npm run dev`) | `.dev.vars` | Git ise ignore karta hai, **kabhi commit nahi** |
| Repo mein | `.dev.vars.example` | Sirf placeholder |
| Tests | Nakli value [vitest.config.ts](vitest.config.ts) mein | Asli secret nahi |
| Online | `BETTER_AUTH_SECRET` | Pehli deploy [scripts/deploy-with-secret.ps1](scripts/deploy-with-secret.ps1) se. Yeh secret banata hai, aarzi file mein rakhta hai, deploy karta hai, phir file mita deta hai |

Secret **chat mein kabhi nahi** aaya. Deploy ke output mein bhi `(hidden)` likha tha.

`BETTER_AUTH_URL` secret nahi hai. Yeh server ka pata hai, aur [cloudflare.config.ts](cloudflare.config.ts) mode dekh kar chunta hai: local par `http://localhost:8787`, online par `workers.dev`.

**Khud samjhao:** local aur online ke secrets alag kyun hone chahiye?

---

## Hissa 11: Caching ka dhyan (Step 03 se joda hua)

- `resources/list` aur `resources/read` ka `cacheScope` **`private`** hai. Ab har user ke notes alag hain, aur shared cache kisi aur ka jawab de sakta tha.
- `tools/list` **`public`** hai. Tools sab ke liye ek jaise hain, is liye admin tool bhi list mein sab ko dikhta hai.

---

## Hissa 12: SSO aur Enterprise-Managed Authorization (sirf samajh)

- **SSO** (instruction 9, ikhtiyari): company ke log apne Okta ya Microsoft account se sign-in karein. Yeh sirf **kaun hai** saabit karta hai. **Kya kar sakta hai** phir bhi hamara server (roles) tay karta hai. Hum yeh step skip kar rahe hain, aur NOTES mein wajah likhenge, kyunke is ke liye test identity provider chahiye.
- **Enterprise-Managed Authorization:** company ka admin **ek dafa** tay karta hai ke kaun se employees server istemal kar sakte hain. Company ka identity provider AI app ko ek **ID-JAG** pass deta hai. Hamara auth server us ki muhar, issuer, audience aur expiry check kar ke **apna** token deta hai. Har employee ko consent button nahi dabana padta.

**Khud samjhao:** SSO aur Enterprise-Managed Authorization mein farq kya hai?

---

## Hissa 13: Asal tajurba: kya ghalat hua aur kaise theek hua

| Masla | Wajah | Hal |
| --- | --- | --- |
| CLI ne SQL nahi banaya | Use database chahiye tha, taake SQLite pehchane | Memory wala khaali SQLite diya ([scripts/auth-cli.config.ts](scripts/auth-cli.config.ts)) |
| Server 5174 par chala | 5173 kisi aur program ke paas tha | Port 8787 pakka (`strictPort`) |
| Local par online wala pata aaya | `.dev.vars` ne `BETTER_AUTH_URL` nahi badla | Config mode dekh kar pata chunta hai |
| Sign-up ke foran baad company nahi mili | Session company se **pehle** banta hai | Consent par membership table se dhoondo |
| Tests mein 403 "Missing Host header" | Test ki request mein `Host` nahi tha | Tests mein `Host` daala. Asli clients hamesha bhejte hain |
| Deploy ruk gaya | `cf` naya Worker bina secret ke nahi banata | Pehli deploy `--secrets-file` ke saath |

---

## Hissa 14: Abhi kya baqi hai (Step 04 complete karne ke liye)

- [ ] **Aap:** claude.ai mein connect, sign-up, note banao aur list karo → `claude.png`
- [ ] **Aap:** ChatGPT mein connect (live URL par) → `chatgpt.png`
- [ ] **Instruction 8:** security review, aur CIMD fetcher ke tests
- [ ] **Instruction 9:** skip, aur NOTES mein wajah
- [ ] **NOTES.md:** sab se upar live URL, sab se neeche Reflection
- [ ] **15 practice questions**, bina AI aur bina code dekhe
- [ ] **Defence video** (5 minute tak): kaam karta dikhao, ek tool shuru se aakhir tak, ek tenant-isolation faisla, aur ek tabdeeli jo aap ne ki
- [ ] Commit, tag `step-04-done`, push: **aap** GitHub Desktop mein

---

## Hissa 15: Security checklist ✅ (har jawab se pehle khud se poochhein)

- Token ki **audience** check hoti hai?
- Company aur user **sirf token** se aate hain, input se kabhi nahi?
- Role **har request** par database se aata hai?
- Har KV key mein **company aur user** hai?
- Secret repo mein ya chat mein to nahi?
- Bahar ka URL fetch karte waqt redirect aur andar ke pate band hain?
- Koi test hai jo **doosra user ban kar** leak dhoondta hai?

---

## Hissa 16: Kitaab aur docs ke links

**Kitaab (pehle yeh parhein):**
- [18.1 Who is calling?](https://agentfactory.panaversity.org/building-ai-workers/securing-connectors/who-is-calling/): Hissa 1, 2
- [18.2 How does signing in become a token?](https://agentfactory.panaversity.org/building-ai-workers/securing-connectors/sign-in-in-one-picture/): Hissa 3, 4
- [18.3 Where does the app send you to sign in?](https://agentfactory.panaversity.org/building-ai-workers/securing-connectors/finding-the-door/): Hissa 3, 5
- [18.7 What may each person do?](https://agentfactory.panaversity.org/building-ai-workers/securing-connectors/permission-per-tool/): Hissa 7, 9
- [18.9 How does one connector serve many companies?](https://agentfactory.panaversity.org/building-ai-workers/securing-connectors/what-a-tenant-is/): Hissa 7, 9
- [Field guide F3, Better Auth from zero](https://agentfactory.panaversity.org/building-ai-workers/securing-connectors/field-guide-securing-connectors/#f3-better-auth-from-zero): Hissa 6
- [20.13 How does a company decide which employees connect?](https://agentfactory.panaversity.org/building-ai-workers/mcp-apps/employees-through-their-company/): Hissa 12

**Official docs:**
- [MCP: Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [MCP: Authorization server discovery](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/authorization-server-discovery)
- [MCP: Client registration](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration)
- [MCP: Enterprise-Managed Authorization](https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization)
- [Better Auth: MCP plugin](https://better-auth.com/docs/plugins/mcp) · [organization plugin](https://better-auth.com/docs/plugins/organization)
