// LinkedIn video post via the Posts API (own personal profile only).
// Flow: initializeUpload -> PUT the bytes to the returned URL ->
// finalizeUpload -> create the post with the video URN. Token (w_member_social,
// 60 days) and the person URN come from environment variables only
// (LINKEDIN_ACCESS_TOKEN, LINKEDIN_PERSON_URN).
// Company Pages are NOT supported here — the Community Management API is
// reviewed and only for registered legal organisations. Keep it to the
// user's own profile, human-written posts, low volume (<=1/day).
const API = "https://api.linkedin.com";

async function linkedin(path, token, body, method = "POST") {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "LinkedIn-Version": "202401",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { /* non-JSON error body */ }
  if (!res.ok) {
    throw new Error(`LinkedIn ${method} ${path} failed (${res.status}): ${(parsed?.message ?? text).toString().slice(0, 500)}`);
  }
  return parsed ?? {};
}

export async function publishLinkedIn({ file, text, title, token, personUrn, dryRun }) {
  const size = (await import("node:fs")).statSync(file).size;
  const steps = [
    `POST /rest/videos?action=initializeUpload owner=${personUrn} fileSizeBytes=${size}`,
    "PUT <uploadUrl> video bytes",
    "POST /rest/videos?action=finalizeUpload",
    `POST /rest/posts author=${personUrn} (video + commentary ${text.length} chars)`,
  ];
  if (dryRun) return { dryRun: true, steps };
  const init = await linkedin("/rest/videos?action=initializeUpload", token, {
    initializeUploadRequest: {
      owner: personUrn,
      fileSizeBytes: size,
      uploadCaptions: false,
      uploadThumbnail: false,
    },
  });
  const value = init.value ?? {};
  if (!value.uploadUrl || !value.video) {
    throw new Error(`LinkedIn initializeUpload returned no upload URL: ${JSON.stringify(init).slice(0, 500)}`);
  }
  const bytes = (await import("node:fs")).readFileSync(file);
  const up = await fetch(value.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "application/octet-stream", "Content-Length": String(size) },
    body: bytes,
  });
  if (!up.ok) throw new Error(`LinkedIn video byte upload failed (${up.status}).`);
  await linkedin("/rest/videos?action=finalizeUpload", token, {
    finalizeUploadRequest: { video: value.video, uploadToken: value.uploadToken },
  });
  const post = await linkedin("/rest/posts", token, {
    author: personUrn,
    commentary: text,
    visibility: "PUBLIC",
    distribution: { feedDistribution: "MAIN_FEED" },
    content: { media: { title: title ?? "SanRemes demo", id: value.video } },
  });
  return { id: post.id ?? value.video, url: post.id ? `https://www.linkedin.com/feed/update/${post.id}/` : null, steps };
}
