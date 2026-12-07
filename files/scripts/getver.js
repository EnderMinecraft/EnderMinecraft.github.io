async function fetchTextFile(url, elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    el.textContent = `(${text.trim()})`;
  } catch (err) {
    console.error(`Failed to fetch ${url}:`, err);
  }
}

async function updateReleaseTag(owner, repo, elementId) {
  const targetElement = document.getElementById(elementId);
  if (!targetElement) return;

  try {
    // Use api.github.com instead of github.com for CORS-enabled JSON
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases/latest`, {
      headers: {
        "Accept": "application/vnd.github+json"
      }
    });

    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);

    const data = await response.json();
    targetElement.textContent = `(${data.tag_name})`;
  } catch (error) {
    console.error(`Failed to fetch release for ${repo}:`, error);
    targetElement.textContent = "(Unavailable)";
  }
}

fetchTextFile("https://enderminecraft.github.io/ver.txt", "data");
fetchTextFile("https://enderminecraft.github.io/vercrckdnbr.txt", "data1");
updateReleaseTag("EnderMinecraft", "ios-port-casioemumsvc", "data2");
