const fail = message => {
  console.error(`Vercel configuration: ${message}`);
  process.exit(1);
};

const raw = process.env.NEXT_PUBLIC_NEXO_API_URL?.trim();
if (!raw) fail("Set NEXT_PUBLIC_NEXO_API_URL to the HTTPS origin of the Render backend before building.");

let api;
try {
  api = new URL(raw);
} catch {
  fail("NEXT_PUBLIC_NEXO_API_URL must be a valid absolute HTTPS origin.");
}

if (api.protocol !== "https:" || api.username || api.password || api.search || api.hash || api.pathname !== "/") {
  fail("NEXT_PUBLIC_NEXO_API_URL must be an HTTPS origin without credentials, an API path, query parameters or a fragment.");
}
if (["localhost", "[::1]", "0.0.0.0"].includes(api.hostname) || api.hostname.endsWith(".localhost") || api.hostname.startsWith("127.")) {
  fail("NEXT_PUBLIC_NEXO_API_URL cannot point to a local backend on Vercel.");
}

for (const [name, value] of Object.entries(process.env)) {
  if (value && /^NEXT_PUBLIC_(?:AZURE_.*|DATABASE_URL|DJANGO_SECRET_KEY|SUPABASE_(?:SERVICE_ROLE_KEY|SECRET_KEY|DB_PASSWORD))$/.test(name)) {
    fail("Backend credentials must only be configured on Render, never in NEXT_PUBLIC_ variables.");
  }
}

console.log("Vercel environment validated; backend credentials stay server-side.");
