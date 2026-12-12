Ta2sema landing page

Run npm start from this directory with Node 24 or later. No dependencies are needed.
Open http://127.0.0.1:4178/ or http://127.0.0.1:4178/en.html.
Run node build-en.cjs after editing index.html to regenerate en.html before publishing.

Run npm run leads in a private terminal to view saved player and venue requests.
Use the same T2S_DATA setting as the server. On Windows the default file is
Documents/Codex/ta2sema-data/requests.sqlite under the current user profile.
Other platforms default to a ta2sema-data directory beside the website directory.
Times are UTC. One player per phone and one venue per phone and details combination.
A repeat submission leaves the existing record unchanged.

Production requires a server for POST /api/leads. Static hosting alone cannot save forms.
Use a persistent private T2S_DATA folder outside the web root. Keep it out of Git.
Run one Node instance with PORT set as needed behind an HTTPS proxy on the same host.
Forward the original Host header. Apply per-client request limits at the proxy.
The Node service also limits requests per direct connection address to 30 per minute.
Restrict access to the database and its backups to the people who handle requests.
No public route lists requests. Review the privacy notice and retention period before launch.

With GitHub Pages, the public forms send to https://api.ta2sema.com/api/leads.
Run the Node signup service alongside the existing API on a free loopback port.
Route only /api/leads on api.ta2sema.com to that service. Keep other API routes
pointed at the existing application. Forward OPTIONS and POST and disable caching
for this route. The signup service handles CORS for ta2sema.com and www.ta2sema.com.
Local previews continue posting to the local server.
