// YouTube Shorts upload via YouTube Data API v3 — there is no separate
// Shorts API. A vertical video of 3 minutes or less is classified as a
// Short automatically. Resumable upload (single PUT for files this size).
// OAuth: refresh token flow (youtube.upload scope). Client id/secret/
// refresh token come from environment variables only (YT_CLIENT_ID,
// YT_CLIENT_SECRET, YT_REFRESH_TOKEN).
// Quota (2026, verified live in the research): 100 videos.insert/day per
// project from its own bucket; other calls share 10,000 units/day.
// Scheduling uses status.publishAt on a private video.
import * as fs from "node:fs";

async function refreshAccessToken(clientId, clientSecret, refreshToken) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`YouTube token refresh failed (${res.status}): ${body.error_description ?? JSON.stringify(body)}`);
  return body.access_token;
}

export async function publishYouTube({ file, title, description, privacy, scheduleAt, clientId, clientSecret, refreshToken, dryRun }) {
  const size = fs.statSync(file).size;
  const steps = [
    "POST oauth2.googleapis.com/token (refresh_token -> access_token)",
    `POST upload/youtube/v3/videos?uploadType=resumable title="${title}" privacy=${privacy}${scheduleAt ? ` publishAt=${scheduleAt}` : ""}`,
    `PUT <upload session> ${size} bytes (video/mp4)`,
  ];
  if (dryRun) return { dryRun: true, steps };
  const accessToken = await refreshAccessToken(clientId, clientSecret, refreshToken);
  const session = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(size),
      "X-Upload-Content-Type": "video/mp4",
    },
    body: JSON.stringify({
      snippet: { title, description, categoryId: "28" },
      status: {
        privacyStatus: privacy,
        ...(scheduleAt ? { publishAt: scheduleAt } : {}),
      },
    }),
  });
  if (!session.ok) {
    throw new Error(`YouTube resumable session failed (${session.status}): ${(await session.text()).slice(0, 500)}`);
  }
  const uploadUrl = session.headers.get("location");
  if (!uploadUrl) throw new Error("YouTube did not return an upload session URL.");
  const bytes = fs.readFileSync(file);
  const up = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Length": String(size), "Content-Type": "video/mp4" },
    body: bytes,
  });
  const body = await up.json().catch(() => ({}));
  if (!up.ok) throw new Error(`YouTube upload failed (${up.status}): ${JSON.stringify(body).slice(0, 500)}`);
  return { id: body.id, url: `https://www.youtube.com/shorts/${body.id}`, steps };
}
