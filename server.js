import express from "express";

const app = express();
const PORT = process.env.PORT || 3000;

const CLIENT_ID = process.env.OAUTH_GITHUB_CLIENT_ID;
const CLIENT_SECRET = process.env.OAUTH_GITHUB_CLIENT_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("Missing OAUTH_GITHUB_CLIENT_ID or OAUTH_GITHUB_CLIENT_SECRET");
  process.exit(1);
}

// Step 1: Redirect to GitHub OAuth
app.get("/auth", (_req, res) => {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    scope: "repo,user",
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

// Step 2: GitHub redirects back here with a code
app.get("/callback", async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send("Missing code parameter");

  try {
    const response = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        code,
      }),
    });

    const data = await response.json();

    if (data.error) {
      return res.status(400).send(`GitHub error: ${data.error_description}`);
    }

    // Send token back to Decap CMS via postMessage
    res.send(`<!doctype html><html><body><script>
      (function() {
        function recieveMessage(e) {
          console.log("recieveMessage %o", e);
          window.opener.postMessage(
            'authorization:github:success:${JSON.stringify({ token: data.access_token, provider: "github" })}',
            e.origin
          );
          window.removeEventListener("message", recieveMessage, false);
        }
        window.addEventListener("message", recieveMessage, false);
        window.opener.postMessage("authorizing:github", "*");
      })();
    </script></body></html>`);
  } catch (err) {
    res.status(500).send(`OAuth error: ${err.message}`);
  }
});

app.get("/", (_req, res) => {
  res.send("Decap CMS OAuth Proxy is running");
});

app.listen(PORT, () => {
  console.log(`OAuth proxy listening on port ${PORT}`);
});
