/**
 * The two pages a person sees while connecting an AI app to this server:
 * /sign-in (email and password, or a new account) and /consent (allow or deny).
 *
 * Better Auth sends the person here with a signed query in the URL. The page sends
 * that query back as `oauth_query`, so Better Auth can carry on the same sign-in
 * flow and return the person to the AI app. The pages hold no logic of their own:
 * every check happens in Better Auth on the server.
 *
 * Security headers: the script is a separate file, so the Content-Security-Policy
 * can forbid inline scripts, and `frame-ancestors 'none'` stops another site from
 * hiding the consent page in a frame and tricking someone into clicking Allow.
 */
const SECURITY_HEADERS = {
	"Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
	"X-Frame-Options": "DENY",
	"Referrer-Policy": "no-referrer",
	"Cache-Control": "no-store",
};

const STYLE = `
body { font-family: system-ui, sans-serif; max-width: 26rem; margin: 3rem auto; padding: 0 1rem; color: #222; }
h1 { font-size: 1.4rem; }
label { display: block; margin-top: 0.8rem; }
input { width: 100%; padding: 0.5rem; margin-top: 0.2rem; box-sizing: border-box; }
button { margin-top: 1rem; padding: 0.6rem 1rem; margin-right: 0.5rem; cursor: pointer; }
.error { color: #b00020; min-height: 1.2rem; }
.muted { color: #666; font-size: 0.9rem; }
ul { padding-left: 1.2rem; }`;

function page(title: string, body: string): Response {
	const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${STYLE}</style>
</head>
<body>
${body}
<script src="/auth-pages.js"></script>
</body>
</html>`;
	return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", ...SECURITY_HEADERS } });
}

export function signInPage(): Response {
	return page(
		"Sign in to Stockroom Notes",
		`<h1>Sign in to Stockroom Notes</h1>
<form id="sign-in">
  <label>Email <input name="email" type="email" required autocomplete="email"></label>
  <label>Password <input name="password" type="password" required minlength="10" autocomplete="current-password"></label>
  <label id="name-row" hidden>Your name <input name="name" autocomplete="name"></label>
  <p class="error" id="error" role="alert"></p>
  <button type="submit" id="submit">Sign in</button>
  <button type="button" id="toggle">I'm new: create an account</button>
</form>
<p class="muted">A new account gets its own company, and you are its admin.</p>`,
	);
}

export function consentPage(): Response {
	return page(
		"Allow access to your notes?",
		`<h1>Allow access to your notes?</h1>
<p class="muted" id="who" hidden>Signed in as <strong id="who-email"></strong>.
  <button type="button" id="switch">Not you? Use another account</button></p>
<p><strong id="client"></strong> wants to:</p>
<ul id="scopes"></ul>
<p class="error" id="error" role="alert"></p>
<button type="button" id="allow">Allow</button>
<button type="button" id="deny">Deny</button>
<p class="muted">You can remove this app's access later by disconnecting it.</p>`,
	);
}

// Plain-language names for the scopes, shown on the consent page.
const SCRIPT = `
const SCOPE_TEXT = {
  "notes:read": "Read your notes",
  "notes:write": "Create and delete your notes",
  "openid": "Know who you are",
  "profile": "See your name",
  "email": "See your email address",
  "offline_access": "Stay connected without asking you again",
};
const query = location.search.slice(1);
const errorBox = document.getElementById("error");

async function post(path, body) {
  const response = await fetch("/api/auth" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ ...body, oauth_query: query }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error_description || "Something went wrong. Try again.");
  return data;
}

function go(data) {
  if (data && data.url) location.href = data.url;
  else errorBox.textContent = "Signed in. You can go back to the app now.";
}

const signIn = document.getElementById("sign-in");
if (signIn) {
  let creating = false;
  document.getElementById("toggle").addEventListener("click", () => {
    creating = !creating;
    document.getElementById("name-row").hidden = !creating;
    document.getElementById("submit").textContent = creating ? "Create account" : "Sign in";
    document.getElementById("toggle").textContent = creating ? "I already have an account" : "I'm new: create an account";
  });
  signIn.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.textContent = "";
    const form = new FormData(signIn);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    try {
      const data = creating
        ? await post("/sign-up/email", { email, password, name: String(form.get("name") || email.split("@")[0]) })
        : await post("/sign-in/email", { email, password });
      go(data);
    } catch (error) {
      errorBox.textContent = error.message;
    }
  });
}

const allow = document.getElementById("allow");
if (allow) {
  const params = new URLSearchParams(query);
  // textContent, never innerHTML: the client's ID comes from the URL.
  document.getElementById("client").textContent = params.get("client_id") || "An app";
  const list = document.getElementById("scopes");
  for (const scope of (params.get("scope") || "").split(" ").filter(Boolean)) {
    const item = document.createElement("li");
    item.textContent = SCOPE_TEXT[scope] || scope;
    list.appendChild(item);
  }
  const answer = async (accept) => {
    errorBox.textContent = "";
    try {
      go(await post("/oauth2/consent", { accept }));
    } catch (error) {
      errorBox.textContent = error.message;
    }
  };
  // Show which account is about to say yes, so nobody approves an app as the wrong
  // person (the browser may still be signed in from an earlier visit).
  fetch("/api/auth/get-session", { credentials: "same-origin" })
    .then((response) => (response.ok ? response.json() : null))
    .then((session) => {
      if (!session || !session.user) return;
      document.getElementById("who-email").textContent = session.user.email;
      document.getElementById("who").hidden = false;
    })
    .catch(() => {});
  // Another account: sign out here, then sign in again in the same connect flow.
  document.getElementById("switch").addEventListener("click", async () => {
    errorBox.textContent = "";
    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: "{}",
      });
      location.href = "/sign-in?" + query;
    } catch {
      errorBox.textContent = "Could not sign out. Try again.";
    }
  });
  allow.addEventListener("click", () => answer(true));
  document.getElementById("deny").addEventListener("click", () => answer(false));
}
`;

export function pagesScript(): Response {
	return new Response(SCRIPT, {
		headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" },
	});
}
