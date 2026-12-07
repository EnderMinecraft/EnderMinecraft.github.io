 var xhr = new XMLHttpRequest(); 
  xhr.onreadystatechange = function() { 
    if (xhr.readyState == 4 && xhr.status == 200) { 
      document.getElementById("data").textContent = "("+ xhr.responseText+")";
    } 
  }; 
  xhr.open("GET", "https://enderminecraft.github.io/ver.txt", true); 
  xhr.send(); 
 var xhr1 = new XMLHttpRequest(); 
  xhr1.onreadystatechange = function() { 
    if (xhr1.readyState == 4 && xhr1.status == 200) { 
      document.getElementById("data1").textContent = "("+ xhr1.responseText+")";
    } 
  }; 
  xhr1.open("GET", "https://enderminecraft.github.io/vercrckdnbr.txt", true); 
  xhr1.send(); 

async function updateReleaseTag(owner, repo, elementId) {
  const targetElement = document.getElementById(elementId);
  if (!targetElement) return;

  try {
    const response = await fetch(`https://github.com/${owner}/${repo}/releases/latest`);
    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);

    const data = await response.json();
    // data.tag_name holds the release version (e.g., "1.19" or "v0.1")
    targetElement.textContent = `(${data.tag_name})`;
  } catch (error) {
    console.error(`Failed to fetch release for ${repo}:`, error);
    targetElement.textContent = "(Unavailable)";
  }
}

// Replace 'YOUR_REPO_1' and 'YOUR_REPO_2' with your actual repository names
updateReleaseTag("enderminecraft", "ios-port-casioemumsvc", "data2");
