// Instagram Reels publishing via the Instagram Graph API.
// Two steps: create a media container (media_type=REELS, video at a PUBLIC
// https URL Meta fetches — localhost will not work), poll until FINISHED,
// then publish it. Requires a Professional (Business/Creator) account;
// personal accounts cannot publish via the API.
// Token + user id come from environment variables only (IG_ACCESS_TOKEN,
// IG_USER_ID) — never from a file in the repo.
// Limits (plan for the stricter number where Meta's own docs disagree):
// Reels 3s–15min, <=300 MB, container expires in 24h, 50 API-published
// posts/rolling 24h.
const API = "https://graph.facebook.com/v21.0";

async function graph(path, params, method = "GET") {
  const url = new URL(`${API}${path}`);
  if (method === "GET") {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(params),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Instagram Graph API ${method} ${path} failed (${res.status}): ${body.error?.message ?? JSON.stringify(body)}`);
  }
  return body;
}

export async function publishInstagram({ file, caption, publicUrl, token, userId, dryRun }) {
  const steps = [
    `POST /${userId}/media media_type=REELS video_url=${publicUrl} (caption ${caption.length} chars, file ${file})`,
    "Poll container status until FINISHED (up to 5 min)",
    `POST /${userId}/media_publish creation_id=<container>`,
  ];
  if (dryRun) return { dryRun: true, steps };
  const container = await graph(`/${userId}/media`, {
    media_type: "REELS",
    video_url: publicUrl,
    caption,
    access_token: token,
  }, "POST");
  if (!container.id) throw new Error(`Instagram container creation returned no id: ${JSON.stringify(container)}`);
  const deadline = Date.now() + 5 * 60 * 1000;
  for (;;) {
    const st = await graph(`/${container.id}`, { fields: "status_code", access_token: token });
    if (st.status_code === "FINISHED") break;
    if (st.status_code === "ERROR" || st.status_code === "EXPIRED") {
      throw new Error(`Instagram container ${container.id} ended ${st.status_code} — check the video URL is public and the file meets the Reels limits.`);
    }
    if (Date.now() > deadline) throw new Error(`Instagram container ${container.id} did not finish within 5 minutes.`);
    await new Promise((r) => setTimeout(r, 10_000));
  }
  const published = await graph(`/${userId}/media_publish`, {
    creation_id: container.id,
    access_token: token,
  }, "POST");
  return { id: published.id, url: `https://www.instagram.com/reel/${published.id}/`, steps };
}
