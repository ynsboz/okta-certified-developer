# Okta Certified Developer (OKDEV1) hour-by-hour checklist

150 one-hour sessions plus one review hour a week: 25 weeks at 7 hours a week, about 175 hours. This assumes you're starting with no programming, identity, or Okta experience. If you can already build a small Node.js/Express app, skip Phase 0 (H001–H036) and start at H037.

- Start date:
- Target exam date:
- Next session: H001
- Exam booked on:
- Result:

## How this file works

**Each session (one hour)**

1. 10 minutes: review flashcards and your notes from the last session.
2. 40 minutes: do the session's task.
3. 10 minutes: write notes in your own words, add 3–5 flashcards, and log anything that broke in the [debug log](#debug-log).

**Each week** holds 6 sessions plus one weekly review hour. In the review hour, go through your flashcards, rate topics in the [topic tracker](#topic-tracker), and fill in the [pace log](#pace-log).

**Moving sessions between weeks**

- Sessions are numbered H001 to H150. Do them in order, because later sessions build on earlier ones.
- **Behind:** at the end of the week, cut your unchecked sessions and paste them at the top of next week's list, just under its review line.
- **Ahead:** cut sessions from the top of next week's list and paste them at the bottom of this week's list.
- Keep sessions in number order. The weekly review line never moves.
- In VS Code on macOS, Option+Up and Option+Down move the current line.
- A deliverable only counts as done once it works. If it doesn't work yet, it moves to next week like any other session.
- If you fall more than a week behind, move your exam date instead of skipping sessions. Put overflow sessions in [Week 26+](#week-26-overflow).

**Other conventions**

- "Study guide: *Name*" means the link called *Name* in the [study guide](https://certification.okta.com/page/okta-developer-wic-exam-study-guide).
- If a feature isn't available in your free org, read its reference page, note that it was missing, and move on.
- Keep API tokens and client secrets in `.env` files. Never commit them, and never share screenshots that show them.
- Skip tutorials that use the Okta CLI, which Okta [deprecated in 2025](https://developer.okta.com/blog/2020/10/09/okta-spring-security-feature-flags). Create apps in the Admin Console instead.
- Your org runs Identity Engine. When a docs page has Classic Engine and Identity Engine versions, use Identity Engine.
- Before Week 10, get a work email or an address on a domain you own. Okta's free org refuses personal addresses like Gmail.
- Treat your Okta org as irreplaceable. An email can create only one org, Okta can't recover a free org whose admin loses its MFA, and a free org deactivates after 90 days without a sign-in. Sign in at least once a month, and follow the lockout precautions in H055, H067, and H068.

## Pace log

| Week | Week of | Target: done through | Actually done through | Ahead (+) or behind (-) |
|---|---|---|---|---|
| 1 | | H006 | | |
| 2 | | H012 | | |
| 3 | | H018 | | |
| 4 | | H024 | | |
| 5 | | H030 | | |
| 6 | | H036 | | |
| 7 | | H042 | | |
| 8 | | H048 | | |
| 9 | | H054 | | |
| 10 | | H060 | | |
| 11 | | H066 | | |
| 12 | | H072 | | |
| 13 | | H078 | | |
| 14 | | H084 | | |
| 15 | | H090 | | |
| 16 | | H096 | | |
| 17 | | H102 | | |
| 18 | | H108 | | |
| 19 | | H114 | | |
| 20 | | H120 | | |
| 21 | | H126 | | |
| 22 | | H132 | | |
| 23 | | H138 | | |
| 24 | | H144 | | |
| 25 | | H150 | | |

## Exam facts

Sources: [exam page](https://certification.okta.com/okdev1-okta-developer-certification-exam), [study guide](https://certification.okta.com/page/okta-developer-wic-exam-study-guide), [FAQ](https://certification.okta.com/page/faq).

- The exam costs $250 and each retake costs $100. It's proctored online through ProctorU and offered in English only.
- Part I: 45 multiple-choice questions in 60 minutes. The practice exam asks you to select "the option or options" that are correct, so expect some questions with more than one right answer.
- Part II: 4 hands-on use cases in 90 minutes, in an org Okta provides. The tasks in a use case build on each other ([how Part II works](https://certification.okta.com/page/learn-more-about-hands-on-items)).
- The exam lasts 150 minutes with no scheduled break. Time left over from Part I doesn't carry into Part II.
- Allowed tools: Postman, JWT.io, Netlify, OIDC Debugger, and the official Okta Help documentation (help.okta.com). The developer.okta.com API reference isn't on the list, so practice the common API calls without it unless certification@okta.com tells you otherwise.
- After a first failure you can retake in 24 hours. After later failures you wait 14 days. The certification is valid for 2 years.
- Okta has launched new "Performance" versions of its Administrator and Professional exams. Nothing has changed for this exam yet, but check the exam page at each phase gate.

---

## Phase 0: Tech foundations (H001–H036)

Resources: [MDN HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP), [javascript.info](https://javascript.info/), [Pro Git](https://git-scm.com/book/en/v2), [Node.js Learn](https://nodejs.org/en/learn), [Express](https://expressjs.com/), [Netlify docs](https://docs.netlify.com/), [Postman Learning Center](https://learning.postman.com/). Postman Echo (`https://postman-echo.com`) is a free test API you can call from Postman.

### Week 1

- [ ] Weekly review hour

- [ ] **H001** Setup. Install VS Code, Node.js LTS, Git, and Postman, and create a free Netlify account. In a terminal, check that `node -v` and `git --version` print version numbers.
- [ ] **H002** Orientation. Skim the [study guide](https://certification.okta.com/page/okta-developer-wic-exam-study-guide) from start to finish without trying to understand it yet. Set up flashcards (Anki or paper) and read through the topic tracker.
- [ ] **H003** HTTP basics. Read MDN's "An overview of HTTP". Write down what a request, a response, a URL, a method, and a status code are.
- [ ] **H004** Methods, status codes, and headers. Skim MDN's "HTTP request methods", "HTTP response status codes", and "HTTP headers". In Postman, send `GET https://postman-echo.com/get` and `GET https://postman-echo.com/status/404`, then read each response's status and headers.
- [ ] **H005** Cookies, HTTPS, and JSON. Read MDN's "Using HTTP cookies" and find out what HTTPS protects. In Postman, send `GET https://postman-echo.com/cookies/set?study=okta` and find the cookie in the response's Cookies tab. Learn JSON syntax.
- [ ] **H006** **Deliverable.** In your browser's DevTools (Network tab), sign in to a site you use and find the sign-in request, its status code, and the cookie set afterward. Don't share screenshots of this, since DevTools can show your password. Then send a GET to `/get` and a POST with a JSON body to `/post` on Postman Echo, and explain each part of both responses in your notes.

### Week 2

- [ ] Weekly review hour

- [ ] **H007** Terminal. Work through MDN's "Command line crash course". Practice `pwd`, `ls`, `cd`, `mkdir`, and running `node -e "console.log('hi')"`.
- [ ] **H008** Git. Read Pro Git chapter 2, "Git Basics", sections 2.1–2.3. Create a `study` folder as a Git repo and practice `git init`, `status`, `add`, `commit`, and `log`.
- [ ] **H009** JavaScript 1. javascript.info: "Hello, world!", "Code structure", "Variables", "Data types", "Basic operators, maths", "Comparisons". Run the examples with `node`, using `console.log` wherever the examples use `alert`.
- [ ] **H010** JavaScript 2. javascript.info: "Conditional branching", "Logical operators", "Loops: while and for", "Functions", "Function expressions", "Arrow functions, the basics".
- [ ] **H011** JavaScript 3. javascript.info: "Objects", "Arrays", "JSON methods, toJSON".
- [ ] **H012** **Deliverable.** Write three small programs: a loop that prints numbers by a rule (for example, FizzBuzz), a function that turns a user object into a sentence, and a script that parses a JSON string and prints two fields. Run each with `node` and commit each one to Git.

### Week 3

- [ ] Weekly review hour

- [ ] **H013** Working with arrays and objects. javascript.info: "Array methods" (focus on `map`, `filter`, `find`), "Object.keys, values, entries", "Destructuring assignment".
- [ ] **H014** Modules and errors. javascript.info: "Modules, introduction", "Export and Import", "Error handling, try...catch". Node also supports the older `require()` style, which you'll see in many samples.
- [ ] **H015** Callbacks and promises. javascript.info: "Introduction: callbacks", "Promise", "Promises chaining".
- [ ] **H016** Async/await. javascript.info: "Error handling with promises", "Async/await". Rewrite one promise chain from H015 using `async`/`await`.
- [ ] **H017** fetch. javascript.info: "Fetch". Node 18 and later include `fetch`. Write a script that fetches `https://jsonplaceholder.typicode.com/users` and prints each user's name and email.
- [ ] **H018** **Deliverable.** A Node script that fetches a list from a public API, prints selected fields, and prints a clear message when the request fails (test it with a wrong URL). Commit it to Git.

### Week 4

- [ ] Weekly review hour

- [ ] **H019** Node.js and npm. Node.js Learn: the "Getting Started" and "Package Management" sections. Run `npm init -y`, install a package, and add a `start` script to `package.json`.
- [ ] **H020** Environment variables. Node.js Learn: the "Command Line" section on environment variables. Load settings from a `.env` file with `node --env-file=.env` or the `dotenv` package, and add `.env` to `.gitignore`.
- [ ] **H021** Express basics. Express docs: "Hello world" and "Basic routing". Build a server with a `GET /hello` route that returns JSON.
- [ ] **H022** Express requests. Read route parameters (`/users/:id`), query strings, and JSON bodies (`express.json()`). Express docs: "Using middleware". Write a middleware function that logs each request.
- [ ] **H023** Status codes and static files. Return 400 and 404 responses with JSON error bodies. Express docs: "Serving static files in Express". Test every route in Postman.
- [ ] **H024** **Deliverable.** An Express server with `GET /hello`, `GET /users/:id`, and `POST /echo`, correct status codes, and its port read from `.env`. Save the requests in a Postman collection and commit the code.

### Week 5

- [ ] Weekly review hour

- [ ] **H025** HTML basics. Follow MDN's beginner HTML tutorial in "Learn web development". Build a page with a heading, a button, and a `<script>` tag.
- [ ] **H026** DOM and events. javascript.info: "DOM tree", "Searching: getElement*, querySelector*", "Modifying the document", "Introduction to browser events". Make the button change text on the page.
- [ ] **H027** Browser storage and fetch. javascript.info: "Cookies, document.cookie", "LocalStorage, sessionStorage". Fetch data from a public API in the page and display it.
- [ ] **H028** Same-origin policy and CORS. Read MDN's "Same-origin policy" and "Cross-Origin Resource Sharing (CORS)", and javascript.info's "Fetch: Cross-Origin Requests". Serve your page on one port (a second Express app with `express.static`, or `npx serve`) and call your Week 4 server on another port. Find the CORS error in DevTools, then fix it on the server with the `Access-Control-Allow-Origin` header or the `cors` package.
- [ ] **H029** Netlify. Deploy your page with Netlify Drop. Then install the Netlify CLI and add a function in `netlify/functions/` that returns JSON (Netlify docs: Functions).
- [ ] **H030** **Deliverable.** Using the Netlify CLI, deploy a page with a button that calls your own Netlify Function and displays its response.

### Week 6

- [ ] Weekly review hour

- [ ] **H031** REST concepts. Learn about resources and URLs, what each verb does, and the MDN glossary entries "Idempotent" and "Safe". Note which of your Week 4 routes are safe and which are idempotent.
- [ ] **H032** Pagination and rate limits. In Postman, send `GET https://api.github.com/repos/nodejs/node/issues?per_page=2`. Find the `Link` header and follow its `rel="next"` URL, then find the rate limit headers. Read MDN's pages on status 429 and the `Retry-After` header. Okta's APIs use the same patterns.
- [ ] **H033** API authentication. Learn the difference between API keys and bearer tokens, and how the `Authorization` header works. In Postman, try basic auth against `https://postman-echo.com/basic-auth` (username `postman`, password `password`).
- [ ] **H034** Postman environments. Postman Learning Center: variables and environments. Create an environment with a `baseUrl` variable and switch your Week 4 collection to use `{{baseUrl}}`.
- [ ] **H035** Postman scripts. Postman Learning Center: scripts. Write a post-response script that checks the status code with `pm.test` and saves a value with `pm.environment.set`.
- [ ] **H036** **Deliverable and Phase 0 gate.** A Postman collection in which a script saves a value from one response and the next request sends it, with status-code tests on both requests. Gate: you can write a small Express app, run it, and call it from Postman.

---

## Phase 1: Identity fundamentals (H037–H054)

Resources: [OAuth 2.0 and OpenID Connect (in plain English)](https://www.youtube.com/watch?v=996OiexHze0), [An Illustrated Guide to OAuth and OpenID Connect](https://developer.okta.com/blog/2019/10/21/illustrated-guide-to-oauth-and-oidc), [OAuth grant types](https://oauth.net/2/grant-types/), [OAuth 2.0 Playground](https://www.oauth.com/playground/), [JWT.io introduction](https://www.jwt.io/introduction), [What are SAML, OAuth, and OIDC?](https://www.okta.com/identity-101/saml-vs-oauth/)

### Week 7

- [ ] Weekly review hour

- [ ] **H037** Authentication vs. authorization. Learn about identity, credentials, and the three factor types (something you know, something you have, something you are). Learn what MFA and passwordless sign-in mean.
- [ ] **H038** Sessions in sign-in. Learn how a session cookie keeps you signed in, how session lifetimes and sign-out work, and how a session at the identity provider differs from a session in the app. Revisit your H006 DevTools notes.
- [ ] **H039** SSO and federation. Learn about the identity provider (IdP) and the service provider (SP), also called the relying party. Learn how trust works through signed assertions or tokens, and the difference between IdP-initiated and SP-initiated sign-in.
- [ ] **H040** SAML basics. Read "What are SAML, OAuth, and OIDC?". Learn what a SAML assertion, attributes, the ACS URL, the entity ID, and metadata are.
- [ ] **H041** Directories and lifecycle. Learn about users, groups, and attributes; joiners, movers, and leavers; provisioning and deprovisioning; and just-in-time (JIT) provisioning and account linking.
- [ ] **H042** **Deliverable.** A one-page glossary of about 30 terms from H037–H041 in your own words, turned into flashcards.

### Week 8

- [ ] Weekly review hour

- [ ] **H043** Watch the first half of "OAuth 2.0 and OpenID Connect (in plain English)". Note the OAuth roles and the problem OAuth solves.
- [ ] **H044** Finish the talk, then read "An Illustrated Guide to OAuth and OpenID Connect". Write down the four OAuth roles, what scopes and consent are, and how access tokens differ from refresh tokens.
- [ ] **H045** Grant types and client types. Read oauth.net's grant types page: authorization code, PKCE, client credentials, device code, and refresh token, plus why the implicit and password grants are legacy. Write down the difference between trusted (confidential) and untrusted (public) clients, and which grant each should use.
- [ ] **H046** Authorization code flow. Step through it in the OAuth 2.0 Playground. Note what each parameter does (`response_type`, `client_id`, `redirect_uri`, `scope`, `state`) and how the code is exchanged for tokens.
- [ ] **H047** PKCE. Step through the PKCE flow in the Playground. Explain what `code_verifier` and `code_challenge` do and how PKCE protects public clients.
- [ ] **H048** **Deliverable.** Draw the authorization code flow and the PKCE flow from memory, label every parameter, then check your drawings against the Playground.

### Week 9

- [ ] Weekly review hour

- [ ] **H049** OpenID Connect. Learn what OIDC adds to OAuth: the ID token, the userinfo endpoint, and the scopes `openid`, `profile`, `email`, and `offline_access`. Run the OpenID Connect flow in the Playground.
- [ ] **H050** JWT structure. Read JWT.io's introduction: the header, payload, and signature, and base64url encoding. Decode the ID token from H049 on JWT.io.
- [ ] **H051** Claims. Learn `iss`, `sub`, `aud`, `exp`, `iat`, `nonce`, `auth_time`, and `amr`. Learn who each token is for: the ID token is for the client app, and the access token is for the API.
- [ ] **H052** Validation. Open `https://accounts.google.com/.well-known/openid-configuration` and find its `jwks_uri`. Learn how an app checks a signature against the JWKS keys and then checks the claims. Compare local validation with introspection, and learn how revocation works.
- [ ] **H053** Token lifetimes and storage. Learn why access tokens are short-lived, how refresh tokens work, and where server apps and single-page apps each keep tokens. Review all your Phase 1 flashcards.
- [ ] **H054** **Deliverable and Phase 1 gate.** Decode a token on JWT.io and write every check an app must make before trusting it, plus when you'd use introspection instead. Gate: without notes, you can draw the authorization code + PKCE flow and explain what each token is for.

---

## Phase 2: Okta as an administrator (H055–H072)

Resources: [Okta Integrator Free Plan](https://developer.okta.com/docs/reference/org-defaults/), [OIDC Debugger](https://oidcdebugger.com/), [Okta Developer Series](https://learning.okta.com/page/development-series-i-okta)

### Week 10

- [ ] Weekly review hour

- [ ] **H055** Your org. Sign up for an Integrator Free Plan org with a work email or an address on your own domain (personal addresses like Gmail are refused), and activate your admin account. The first sign-in makes you set up Okta Verify on your phone. Then add Google Authenticator or a passkey in Security > Authenticators and set it up on your own account as well, so a lost phone or a policy mistake can't lock you out for good. Note your Okta domain, which is your admin URL without `-admin`. Tour the Admin Console, then enroll in the Okta Developer Series.
- [ ] **H056** Users. In Directory > People, create users with different activation and password options and watch their statuses change. Suspend, unsuspend, reset the password of, and deactivate a user. You can only have 10 active users, so delete test users once you're done with them.
- [ ] **H057** User statuses. Study guide: *User Status* and *Understanding User Status Values*. Draw a diagram of the statuses (STAGED, PROVISIONED, ACTIVE, RECOVERY, LOCKED_OUT, PASSWORD_EXPIRED, SUSPENDED, DEPROVISIONED) and the actions that move a user between them.
- [ ] **H058** Groups and group rules. Create two groups and add members by hand. Create a group rule based on an attribute (for example, department) and check that a new user lands in the right group.
- [ ] **H059** Universal Directory and the System Log. In the Profile Editor, add a custom attribute to the Okta user profile, and learn what profile sourcing means. In the System Log, find the events for your changes.
- [ ] **H060** **Deliverable.** 3 users, 2 groups, and a group rule driven by your custom attribute. Find each change in the System Log and note its event type.

### Week 11

- [ ] Weekly review hour

- [ ] **H061** OIDC app types. Study guide: *Recommended Flow by Application Type*. Learn the Web, SPA, Native, and API Services app types and the grants each uses. Create a Web app integration and look at every setting.
- [ ] **H062** Authorization servers. Study guide: *What is an authorization server*. Compare the org authorization server with the custom one named "default". In Security > API, look at the default server's issuer, scopes, claims, and access policies.
- [ ] **H063** OIDC Debugger. Watch the exam page's prep video "Creating an OIDC App and testing it with OIDC Debugger". Add `https://oidcdebugger.com/debug` as a redirect URI on your app, get an ID token with OIDC Debugger, and decode it on JWT.io.
- [ ] **H064** Claims and scopes. Add a `groups` claim (filter: matches regex `.*`) and a custom scope to the default authorization server. Request the scope and check the claim on JWT.io.
- [ ] **H065** Access policies and Trusted Origins. Learn what access policy rules control: which clients, grant types, and scopes they allow, and token lifetimes. Study guide: *Enable CORS*. Learn when an origin needs CORS, redirect, or both.
- [ ] **H066** **Deliverable.** An ID token from your org that includes your `groups` claim, and an access token that includes your custom scope. Use the `iss` claim to note which authorization server issued each.

### Week 12

- [ ] Weekly review hour

- [ ] **H067** Session and sign-in policies. Study guide: *Okta Sign On Policy*. Compare the global session policy with authentication policies (app sign-in policies). Create an authentication policy for one app that requires two factors. Make these changes on your test app only, and leave the Okta Admin Console app's policy alone: locking your admin out of a free org can't be undone.
- [ ] **H068** Authenticators and passwords. In Security > Authenticators, choose which authenticators users can enroll and use. Email is usually the easiest to test. Keep at least two authenticators enabled, and never deactivate one your admin account signs in with. Study guide: *Password Policy*. Learn the complexity, lockout, and recovery settings.
- [ ] **H069** Self-service registration. Set up a profile enrollment policy that lets users sign up for your app, then register a test user. Okta Learning: Implement B2C Self-Service Registration with Okta.
- [ ] **H070** External identity providers. Study guide: *External Identity Providers* and *Account Linking and Just-in-Time Provisioning*. Learn routing rules, account linking, and JIT provisioning. Optional: set up Google as an identity provider.
- [ ] **H071** Sign-in options. Study guide: *Okta Sign-In Widget* and *Application Types*. Write the pros and cons of the Okta-hosted sign-in page, the embedded Sign-In Widget, and a fully custom sign-in page.
- [ ] **H072** **Deliverable and Phase 2 gate.** An app that asks for a second factor at sign-in, and a working self-service registration. Gate: without a tutorial, you can create an OIDC app, assign it, add a claim, and require MFA for it.

---

## Phase 3: Okta APIs in Postman (H073–H102)

Resources: [Okta Postman collections](https://www.postman.com/okta-eng/okta-public-api-collections/overview), [Implement OAuth for Okta](https://developer.okta.com/docs/guides/implement-oauth-for-okta/main/). The Authentication API in H091–H092 comes from Classic Engine, but Identity Engine still supports it ([Okta Help](https://help.okta.com/oie/en-us/Content/Topics/identity-engine-upgrade/self-service/custom-sign-in-page.htm)).

### Week 13

- [ ] Weekly review hour

- [ ] **H073** API token and Postman. Watch the exam page's prep video "Downloading and Setting Up Postman". Create an API token (Security > API > Tokens), import Okta's Postman collections, set your org URL and token in the collection's environment, and list users.
- [ ] **H074** Verbs, headers, and media types. Study guide: *Media Types*. Learn which verb Okta uses for each kind of operation (for users, `POST` updates part of a profile and `PUT` replaces all of it). Learn the required headers (`Accept`, `Content-Type`) and how `User-Agent` and `X-Forwarded-For` identify where a request came from.
- [ ] **H075** Pagination and search. Study guide: *Pagination* and *Users API - List Users*. Use `limit`, `after`, and the `Link` header, plus the `q`, `filter`, and `search` parameters.
- [ ] **H076** Rate limits. Study guide: *Rate Limits*, plus its link on rate limit headers. Learn the `X-Rate-Limit-Limit`, `X-Rate-Limit-Remaining`, and `X-Rate-Limit-Reset` headers and the 429 response. Free orgs have lower limits.
- [ ] **H077** Errors and CORS. Study guide: *Okta Error Codes and Descriptions* and *Cross-Origin Resource Sharing (CORS)*. Learn the error object's fields (`errorCode`, `errorSummary`, `errorCauses`) and which Okta endpoints a browser may call. Then use the Trusted Origins API (study guide: *Trusted Origins API*) to create an origin with both `CORS` and `REDIRECT` scopes, list your origins, and delete the one you made.
- [ ] **H078** **Deliverable.** In Postman, page through users two at a time, cause a 400 error (bad body) and a 404 error (bad ID), read both error bodies, and record the rate limit headers from one response.

### Week 14

- [ ] Weekly review hour

- [ ] **H079** Create users. Study guide: *Users API - Request Parameters* and *Users API - Create User in Group*. Create a user with a password, one without credentials, one with `activate=false`, and one directly in a group.
- [ ] **H080** User lifecycle operations. Activate, deactivate, suspend, unsuspend, unlock, reset the password of, expire the password of, and delete users. Also reset a test user's authenticators, once in the Admin Console and once with `POST /api/v1/users/{id}/lifecycle/reset_factors` (study guide: *Users API - Reset Authenticator*). Deleting takes two calls: the first deactivates the user and the second deletes them. Note which statuses allow each call.
- [ ] **H081** Groups API. Study guide: *Add Group*, *Group Operations*, *Create Group Rule*. Create and update groups, list and change their members, and create and activate a group rule. Okta Learning: Explore the Okta Data Model via the Okta Core API.
- [ ] **H082** Apps API. Study guide: *Apps API* and *Apps API - List groups assigned to application*. List apps, assign a user and a group to an app, and list the groups assigned to it.
- [ ] **H083** Profiles and sourcing. Study guide: *User Properties* and *Provider Object*. Update profile attributes, including your custom one, and learn how profile sourcing changes what you can edit.
- [ ] **H084** **Deliverable.** A joiner, mover, leaver lifecycle done only through the API: create a staged user, activate them, change their department so a group rule moves them, assign an app, then suspend, deactivate, and delete them. Save each request in a Postman folder.

### Week 15

- [ ] Weekly review hour

- [ ] **H085** Schemas API. Study guide: *User Schema Property Types and Validation* and *Schema API*. Read the user schema, add a custom property with validation, and look at an app's user schema.
- [ ] **H086** Policies API. Study guide: *Authorization Servers - Policy Operations*, *Okta Sign On Policy*, *Password Policy*. List policies by type and read their rules. Compare them with what you set up in H067–H069.
- [ ] **H087** Authenticators API. Study guide: *Authenticators Administration API*. List authenticators, read one, and learn which operations the API supports.
- [ ] **H088** Authorization Servers API. Study guide: *Create an Authorization Server*. Create an authorization server, then add a scope and a claim to it.
- [ ] **H089** Authorization server policies. Add an access policy and a rule to your new server through the API, then get a token from it.
- [ ] **H090** **Deliverable.** Using only the API, create a custom user attribute and a custom authorization server with a scope, a claim, and a policy rule. A token from that server shows your claim.

### Week 16

- [ ] Weekly review hour

- [ ] **H091** Authentication API. Study guide: *Authentication transaction model* and *Authentication API*. Learn the `/api/v1/authn` transaction states (`SUCCESS`, `MFA_REQUIRED`, `PASSWORD_EXPIRED`, `LOCKED_OUT`, and others), the `stateToken`, and the `sessionToken`. In Identity Engine, `/authn` is kept only for backward compatibility: it checks the global session policy but never an app's authentication policy.
- [ ] **H092** Try `/authn`. In Postman, call `/api/v1/authn` for a test user and get a `sessionToken`. Try a wrong password and read the response.
- [ ] **H093** Session token to browser session. Study guide: *Session Token* and *Retrieving a session cookie by visiting an application embed link*. Use the session token in an `/authorize` request and confirm in DevTools that Okta set a session cookie.
- [ ] **H094** Sessions API. Study guide: *Get Current Session* and *Clear User Sessions*. While signed in, open `https://{yourOktaDomain}/api/v1/sessions/me` in the browser. Close a session, then clear all of a user's sessions through the API.
- [ ] **H095** Ways to create a session. Compare the Okta-hosted sign-in page, `/authorize` with a session token, and an app embed link, and note why Okta doesn't recommend `/authn` session tokens in Identity Engine (see H091). Study guide: *Suspend User*. Learn what suspending a user does to their sessions.
- [ ] **H096** **Deliverable.** Sign in through `/authn`, turn the session token into a browser session, and confirm the session exists. Then clear the user's sessions through the API and confirm the browser is signed out.

### Week 17

- [ ] Weekly review hour

- [ ] **H097** `/authorize` and `/token`. Study guide: *Implement the Authorization Code Flow* (under Part II). Run the authorization code flow against your custom authorization server, either with Postman's OAuth 2.0 helper or as separate requests.
- [ ] **H098** `/userinfo`, `/keys`, and refresh tokens. Call `/userinfo` with an access token. Fetch the JWKS and match its `kid` to the one in your token's header. Study guide: *Get a Refresh Token*. Enable the refresh token grant, request `offline_access`, and use the refresh token.
- [ ] **H099** `/introspect` and `/revoke`. Study guide: *OpenID Connect & OAuth 2.0 API - Introspect Endpoint* and *Validate Access Tokens Overview*. Introspect a token, revoke it, and introspect it again. Note when to use each check: introspection sees revocations but costs a network call, while local validation is fast but can't see revocations.
- [ ] **H100** Client credentials. Create an API Services app, give your custom authorization server a scope and rule for it, and get a token with the client credentials grant.
- [ ] **H101** OAuth for Okta. Read "Implement OAuth for Okta". Only the org authorization server issues tokens for Okta's own APIs, using scopes like `okta.users.read`. Then read study guide: *Dynamic Client Registrations API* and *Enable Consent using the APIs*.
- [ ] **H102** **Deliverable and Phase 3 gate.** A Postman folder that gets a client credentials token, introspects it (`"active": true`), revokes it, and introspects it again (`"active": false`), plus a refresh token request. Gate: using only the API reference, you can do the common user, group, app, and token operations in Postman.

---

## Phase 4: Build the Part II use cases (H103–H132)

H103–H108 cover federating an app (33% of Part II), H109–H114 securing an API (20%), H115–H120 the Sign-In Widget (20%), and H121–H126 the Management SDK (27%). H127–H132 cover hooks, which are 9% of Part I. Resource: [Okta Journeys](https://developer.okta.com/docs/journeys/).

### Week 18

- [ ] Weekly review hour

- [ ] **H103** Run the sample. Clone [okta-express-sample](https://github.com/okta-samples/okta-express-sample), create a Web app integration with the redirect URIs from the sample's README, and put your client ID and client secret in `.okta.env`. Set `ORG_URL` to `https://{yourOktaDomain}/oauth2/default`, not your plain Okta domain. The sample builds its discovery URL from `ORG_URL`, and the plain domain points it at the org authorization server, which doesn't have your H064 claim and scope. Then sign in.
- [ ] **H104** Read the sample. Find where it starts the redirect, handles the callback, and stores the user's session. Map each step to your H048 drawing.
- [ ] **H105** Show claims. The sample's profile page shows data from `/userinfo`, not the ID token. Decode the `idToken` that passport passes to the callback in `app.mjs` (base64url-decode its middle part) and show its claims on the profile page, including the `groups` claim from H064.
- [ ] **H106** Custom claim. Study guide: *Create Claims* (under Part II). Add a claim from your custom user attribute and show it on the profile page.
- [ ] **H107** Logout. Study guide: *Sign users out of your app*. Implement app logout, which ends the local session, and Okta logout, which calls `/logout` with `id_token_hint` and `post_logout_redirect_uri`. Test both. Okta Learning: Sign In Your Users and Secure Sessions with Okta.
- [ ] **H108** **Deliverable.** A profile page that shows the claims, including your custom one, and a logout after which signing in asks for credentials again.

### Week 19

- [ ] Weekly review hour

- [ ] **H109** Run the API sample. Clone [okta-express-js-api-quickstart](https://github.com/okta-samples/okta-express-js-api-quickstart), set the issuer and audience in `server.js` to match your custom authorization server, and call it from Postman with an access token. It listens on port 3000 like your H103 app, so change its port (for example, to 3001), since the H103 app's callback URL is hardcoded to 3000.
- [ ] **H110** Read the validation code. The checks run inside `verifyAccessToken` from `@okta/jwt-verifier`, so read that library's code in `node_modules` too. Find where it checks the signature, issuer, audience, and expiry, and compare it with your H054 checklist.
- [ ] **H111** Scope checks. Require a scope on each route. Return 401 when the token is missing or invalid, and 403 when the token lacks the scope.
- [ ] **H112** Call the API from your app. Add the API's scope to the hardcoded `scope` string in your H103 app's `app.mjs`, keep the `accessToken` that passport passes to the callback, send it to the API as a bearer token, and show the API's response.
- [ ] **H113** Machine-to-machine caller. Write a Node script that gets a client credentials token (as in H100) and calls the API. Okta Learning: Secure APIs with Okta API Access Management (paid, optional).
- [ ] **H114** **Deliverable.** The API returns 200 when the token has the right scope, 401 when there's no token, and 403 when the scope is missing. Both your web app and your script can call it.

### Week 20

- [ ] Weekly review hour

- [ ] **H115** Widget setup. Read [Embedded Sign-In Widget fundamentals](https://developer.okta.com/docs/guides/embedded-siw/main/). Create a SPA app integration, and enable the Interaction Code grant on the app, for the org, and in your authorization server's access policy rule. Add your local URL to Trusted Origins.
- [ ] **H116** First widget page. Build the guide's one-page sample, loading the widget from the CDN and configuring your issuer, client ID, redirect URI, and scopes. Sign in and show the user's email.
- [ ] **H117** Customize. Study guide: *Okta Sign-In Widget Guide* and *Github - Okta Sign-In Widget*. Change the logo, colors, and text, and turn the registration and password reset links on and off. Okta Learning: Brand Your Okta Customer Identity Experience.
- [ ] **H118** Enforce MFA. Give the app an authentication policy that requires two factors. Sign in through the widget and enroll a new authenticator when it asks.
- [ ] **H119** Sessions and deployment. Create an Okta session for the user (see H093–H095). Add two sign-out buttons: app logout with `authClient.tokenManager.clear()`, which keeps the Okta session, and global logout with `authClient.signOut()`, which ends it too (study guide: *Okta Sign-in Widget - authClient* and *Auth SDK for JS*). Deploy the page to Netlify, and add the Netlify URL to the app's sign-in and sign-out redirect URIs and to Trusted Origins.
- [ ] **H120** **Deliverable.** A Netlify page where the widget signs a user in, asks for MFA, and shows the user's email.

### Week 21

- [ ] Weekly review hour

- [ ] **H121** SDK setup. Install [`@okta/okta-sdk-nodejs`](https://github.com/okta/okta-sdk-nodejs), create a client using your org URL and API token from `.env`, and list users.
- [ ] **H122** Create users. Create one activated user and one staged user. Handle the error you get when the login already exists.
- [ ] **H123** Groups. Find a group by name, or create it if it doesn't exist, then add users to it.
- [ ] **H124** Apps. Assign the group to an app and check the assignment in the Admin Console.
- [ ] **H125** Make it reliable. Read users from a `users.json` file, skip users who already exist, log failures, and handle rate limits (the SDK's README covers automatic retries).
- [ ] **H126** **Deliverable.** An onboarding script that takes a JSON file and creates the users, the group, and the app assignment, plus a cleanup script that deactivates and deletes those users.

### Week 22

- [ ] Weekly review hour

- [ ] **H127** Event hook endpoint. Read [Event hooks](https://developer.okta.com/docs/concepts/event-hooks/). Write a Netlify Function that answers Okta's one-time verification request and logs the events Okta sends.
- [ ] **H128** Register the event hook. Study guide: *Event Hooks - Create* and *Event Hooks - AuthScheme Object*. Register the hook with an auth header that your function checks, verify the hook, and subscribe to `user.lifecycle.create`. Create a user and find the event in your function's logs.
- [ ] **H129** Token inline hook. Read [Inline hooks](https://developer.okta.com/docs/concepts/inline-hooks/) and study guide: *Token Inline Hook Reference*. Write a function that adds a claim, attach the hook to an access policy rule on your custom authorization server, and check the claim on JWT.io.
- [ ] **H130** Registration inline hook. Study guide: *Registration Inline Hook Reference*. Write a function that rejects sign-ups from one email domain, attach it to your profile enrollment policy, and test it.
- [ ] **H131** SAML assertion and password import hooks. Study guide: *SAML Assertion Inline Hook Reference* and *Password Import Inline Hook Reference*. For each hook, write down what triggers it, what Okta sends, and what your response can change.
- [ ] **H132** **Deliverable and Phase 4 gate.** A working event hook and token inline hook, plus a one-page summary of all four inline hook types. Gate: using only your notes, you can rebuild each Part II use case from a blank setup.

---

## Phase 5: Exam prep (H133–H150)

### Week 23

- [ ] Weekly review hour

- [ ] **H133** System Log. Filter by event type, actor, target, and outcome. Find the failed sign-ins and API errors from your debug log.
- [ ] **H134** Errors and statuses. Study guide: *Okta Error Codes and Descriptions*. Try three operations that a user's status doesn't allow (for example, activating a user who is already active) and read the errors.
- [ ] **H135** Free practice exam. Take the [Okta Developer Practice Exam](https://certification.okta.com/okta-developer-practice-exam) (20 questions, 60 minutes) without notes. The exam takes the whole hour. Record the result in the practice exam log.
- [ ] **H136** Review the practice exam. Read the feedback on every question, and set the matching topic tracker rows to 1.
- [ ] **H137** Restudy, first pass. Work through your weakest topics.
- [ ] **H138** Restudy, second pass. Write a flashcard for every question you missed.

### Week 24

- [ ] Weekly review hour

- [ ] **H139–H141** Premier Practice Exam, in one 3-hour sitting on a day off. Take the [Premier Practice Exam](https://certification.okta.com/okdevp1-okta-developer-premier-practice-exam): $75 for 7 attempts, with 18 questions and 3 hands-on use cases. Record the result in the practice exam log.
- [ ] **H142** Redo the hands-on tasks you failed, from scratch and without notes (part 1).
- [ ] **H143** Redo the hands-on tasks you failed (part 2).
- [ ] **H144** Review the Part I questions you missed and update the topic tracker.

### Week 25

- [ ] Weekly review hour

- [ ] **H145** Drill: federate an app with OIDC and show its claims, using a new app integration. Spend 20 minutes using only the tools the exam allows, then use the rest of the hour to fix gaps.
- [ ] **H146** Drill: onboard users with the SDK and APIs. 20 minutes, then fix gaps.
- [ ] **H147** Drill: secure an API and call it from a client app. 20 minutes, then fix gaps.
- [ ] **H148** Drill: Sign-In Widget with MFA and a session. 20 minutes, then fix gaps.
- [ ] **H149** Final fixes. Work on every topic still rated 1, and check the study guide for revisions.
- [ ] **H150** Book the exam. Check your computer against ProctorU's requirements, go through the "Ready to book?" checklist, and book the exam at least 24 hours ahead.

### Week 26+ (overflow)

- [ ] Weekly review hour

Paste sessions here if you run past Week 25. Copy this section for each extra week.

---

## Ready to book?

- [ ] I can explain every topic in the topic tracker in a sentence or two.
- [ ] I can do each Part II use case in about 20 minutes using only the tools the exam allows.
- [ ] My first Premier Practice attempt went well in both parts.
- [ ] I've checked the study guide for revisions.

## Exam day

- [ ] Valid ID
- [ ] Webcam, microphone, and speakers working
- [ ] Windows 10+ or macOS 11+
- [ ] Wired internet connection of at least 3 Mbps
- [ ] Guardian Browser installed
- [ ] Postman, Netlify, JWT.io, and OIDC Debugger ready
- [ ] Eat and use the restroom beforehand, because the exam runs 150 minutes with no scheduled break
- [ ] In Part II, do the tasks in order, since later tasks depend on earlier ones
- [ ] Exam taken

---

## Topic tracker

The topics below are paraphrased from the [study guide](https://certification.okta.com/page/okta-developer-wic-exam-study-guide). Rate each one: 1 = can't explain it, 2 = can explain it, 3 = can explain it and do it in your org.

### Part I

**Authentication (9%)**

| Topic | Sessions | Rating |
|---|---|---|
| Authentication API transaction model | H091, H092 | |
| Pros and cons of each sign-in option: custom page, Okta-hosted page, Sign-In Widget, external identity providers | H070, H071 | |
| Ways to create an Okta session | H093, H095 | |
| Getting a session cookie through the `/authorize` endpoint | H093 | |
| Managing sessions with the Sessions API | H094 | |

**SSO and API Access Management with OIDC and OAuth (18%)**

| Topic | Sessions | Rating |
|---|---|---|
| Getting tokens with the authorization code flow | H046, H063, H097 | |
| Validating tokens | H052, H110 | |
| Getting a new access token with a refresh token | H098 | |
| Revoking tokens with `/revoke` | H099 | |
| Trusted vs. untrusted clients, and the right flow for each | H045 | |
| Why authorization code (with PKCE) is safer than implicit | H045, H047 | |
| Which flow a service uses to call an API | H045, H100 | |
| How OIDC delivers SSO, and every actor in an OIDC flow | H039, H049 | |
| Which flow fits each app type | H061 | |
| Introspection vs. signature validation | H052, H099 | |
| Calling the API efficiently and securely (rate limits, local validation) | H076, H099 | |

**Lifecycle Management (16%)**

| Topic | Sessions | Rating |
|---|---|---|
| Users API operations | H079, H080 | |
| User objects, user statuses, profile sourcing | H056, H057, H083 | |
| Managing groups, group membership, and group rules with the Groups API | H058, H081 | |
| How JIT provisioning works and when to use it | H041, H070 | |

**Administrative APIs (20%)**

| Topic | Sessions | Rating |
|---|---|---|
| Okta user schema | H059, H085 | |
| App schemas | H085 | |
| Policies and rules, and how they affect operations | H067, H086, H089 | |
| MFA and the Authenticators administration API | H068, H087 | |
| OAuth configuration in Okta (authorization servers) | H062, H088 | |
| API Access Management, dynamic client registration, consent | H062, H101 | |
| Apps API: app properties, assignments, groups assigned to an app | H082 | |

**Debug Techniques (9%)**

| Topic | Sessions | Rating |
|---|---|---|
| Investigating issues with the System Log, Admin Dashboard, APIs, and tasks | H059, H133 | |
| Okta error codes | H077, H134 | |
| When to make API calls, and which user statuses allow each call | H080, H134 | |

**Design Principles (18%)**

| Topic | Sessions | Rating |
|---|---|---|
| Correct HTTP verbs | H074 | |
| Correct request headers | H074 | |
| Identifying where a request came from with `User-Agent` and `X-Forwarded-For` | H074 | |
| Reading response headers, errors, and status codes | H077 | |
| Pagination | H075 | |
| Media types | H074 | |
| CORS | H028, H077 | |
| Rate limiting | H076 | |
| Redirect vs. CORS as a Trusted Origin | H065, H077, H115 | |
| App logout and global (Okta) logout | H107, H119 | |

**Okta Hooks (9%)**

| Topic | Sessions | Rating |
|---|---|---|
| Token inline hook | H129 | |
| Registration inline hook | H130 | |
| SAML assertion inline hook | H131 | |
| Password import inline hook | H131 | |
| Creating event hooks and event hook objects | H127, H128 | |
| Event hook auth scheme | H128 | |

**Sign-In Widget (2%)**

| Topic | Sessions | Rating |
|---|---|---|
| Configuring and customizing the Sign-In Widget | H116, H117 | |

### Part II

| Use case | Weight | Sessions | Rating |
|---|---|---|---|
| Onboard users with the Management SDK and the Users/Groups APIs | 27% | H079–H084, H121–H126, H146 | |
| Federate an app with OIDC and display ID token claims | 33% | H103–H108, H145 | |
| Secure an API with OAuth and call it from a client app | 20% | H097–H102, H109–H114, H147 | |
| Sign-In Widget: custom sign-in, MFA, and a user session | 20% | H093–H095, H115–H120, H148 | |

---

## Practice exam log

| Date | Exam | Part I | Part II | Weakest areas | Next steps |
|---|---|---|---|---|---|
| | Free practice exam | | n/a | | |
| | Premier Practice, attempt 1 | | | | |

## Debug log

| Date | What I was doing | Error | Cause | Fix |
|---|---|---|---|---|
| | | | | |
