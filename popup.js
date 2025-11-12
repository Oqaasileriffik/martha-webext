function sendToActiveTab(message, cb){
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs || !tabs.length) return cb && cb();
    chrome.tabs.sendMessage(tabs[0].id, message, cb);
  });
}

document.getElementById("btn-read").addEventListener("click", () => {
  sendToActiveTab({ action: "read_selected_text" });
});

document.getElementById("btn-toggle").addEventListener("click", () => {
  sendToActiveTab({ type: "toggle_floating" });
});

document.getElementById("btn-reset").addEventListener("click", () => {
  sendToActiveTab({ type: "reset_consent" });
});

// PDF/DOCX i popup
chrome.tabs.query({ active: true, currentWindow: true }, (tabs)=>{
  const el = document.getElementById("doc-actions");
  if (!tabs || !tabs.length) return;
  const url = (tabs[0].url || "").toLowerCase();
  if (url.endsWith(".pdf") || url.endsWith(".docx")) {
    el.style.display = "block";
    const btn = document.getElementById("btn-open-reader");
    btn.textContent = url.endsWith(".pdf") ? "Åbn PDF i Martha Reader" : "Åbn Word i Martha Reader";
    btn.onclick = () => {
      const u = chrome.runtime.getURL("viewer.html") + "?src=" + encodeURIComponent(url);
      chrome.tabs.create({ url: u });
    };
  }
});
