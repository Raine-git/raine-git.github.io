const env = (key: string) => Deno.env.get(key) || "";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type" };
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: cors });
const valid = /^content\/(?:blogs\/[a-z0-9]+(?:-[a-z0-9]+)*\.md|albums\/[a-z0-9]+(?:-[a-z0-9]+)*\.json)$/;

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ message: "POST required." }, 405);
  try {
    const auth = await fetch(env("SUPABASE_URL") + "/auth/v1/user", { headers: {
      apikey: env("SUPABASE_ANON_KEY"), Authorization: req.headers.get("Authorization") || ""
    } });
    if (!auth.ok) return json({ message: "Please sign in again." }, 401);
    const user = await auth.json();
    if (!user.id || user.id !== env("CONTENT_OWNER_ID")) return json({ message: "Owner access required." }, 403);
    const { action, path, sha, content } = await req.json();
    const headers = { Authorization: "Bearer " + env("CONTENT_GITHUB_TOKEN"), "User-Agent": "raine-content-editor", "Content-Type": "application/json" };
    const base = "https://api.github.com/repos/" + env("CONTENT_REPO");
    let response;
    const imagePath = /^content\/uploads\/[a-zA-Z0-9_-]+\.(?:jpeg|jpg|png|gif|webp|avif)$/;
    if (action === "asset" && imagePath.test(path)) {
      const file = await fetch(base + "/contents/" + path + "?ref=main", { headers });
      if (!file.ok) return json({ message: "Image unavailable." }, file.status);
      const blob = await fetch(base + "/git/blobs/" + (await file.json()).sha, { headers });
      if (!blob.ok) return json({ message: "Image unavailable." }, blob.status);
      return json("data:image/" + path.split(".").pop().replace("jpg","jpeg") + ";base64," + (await blob.json()).content.replace(/\s/g,""));
    }
    if (action === "upload" && /^content\/uploads\/[a-f0-9-]{36}\.(jpeg|png|gif|webp|avif)$/.test(path)) {
      const saved = await fetch(base + "/contents/" + path, { headers, method:"PUT",
        body: JSON.stringify({ branch:"main", message:"Upload image", content }) });
      if (!saved.ok) return json({ message:"Image upload failed." }, saved.status);
      return json(path.slice("content".length));
    }
    if (action === "list" && ["content/blogs", "content/albums"].includes(path)) {
      response = await fetch(base + "/git/trees/main?recursive=1", { headers });
      if (response.ok) {
        const result = await response.json();
        if (result.truncated) return json({ message: "Repository listing is incomplete." }, 502);
        return json(result.tree.filter((f: any) => valid.test(f.path) && f.path.startsWith(path + "/"))
          .map((f: any) => ({ path: f.path, sha: f.sha, name: f.path.slice(path.length + 1) })));
      }
    } else if (valid.test(path) && ["read", "exists", "write", "remove"].includes(action)) {
      const target = base + "/contents/" + path;
      if (action === "read" || action === "exists") {
        response = await fetch(target + "?ref=main", { headers });
        if (action === "exists" && (response.ok || response.status === 404)) return json(response.ok);
        if (response.ok) {
          const file = await response.json();
          const blob = await fetch(base + "/git/blobs/" + file.sha, { headers });
          if (!blob.ok) return json({ message: "Could not read file." }, 502);
          const bytes = Uint8Array.from(atob((await blob.json()).content), c => c.charCodeAt(0));
          return json({ text: new TextDecoder().decode(bytes), sha: file.sha });
        }
      } else {
        const body: Record<string,unknown> = { branch: "main", message: (action === "remove" ? "Remove " : "Save ") + path };
        if (sha) body.sha = sha;
        if (action === "write") {
          const bytes = new TextEncoder().encode(content);
          let binary = "";
          for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i,i+32768));
          body.content = btoa(binary);
        }
        response = await fetch(target, { headers, method: action === "remove" ? "DELETE" : "PUT", body: JSON.stringify(body) });
        if (response.ok) return json((await response.json()).content?.sha || null);
      }
    } else return json({ message: "Unsupported content operation." }, 400);
    return json({ message: response.status === 409 || response.status === 422 ? "Save conflict. Reload before saving again." : "Content repository request failed (" + response.status + ")." }, response.status);
  } catch { return json({ message: "Could not process the content request." }, 500); }
});
