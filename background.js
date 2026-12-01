const TITLE = 'Plex Float: pop out / return to tab';
function isPlex(url) {
  try {
    const u = new URL(url);
    return (u.protocol === 'http:' || u.protocol === 'https:') && (u.pathname.startsWith('/web') || u.hostname === 'app.plex.tv');
  } catch { return false; }
}
async function setState(tabId, popped) {
  await Promise.allSettled([
    chrome.action.setBadgeText({ tabId, text: popped ? 'OUT' : '' }),
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#E5A00D' }),
    chrome.action.setTitle({ tabId, title: popped ? 'Plex Float: return to tab' : TITLE })
  ]);
}
async function report(tabId, error) {
  await Promise.allSettled([
    chrome.action.setBadgeText({ tabId, text: '!' }),
    chrome.action.setTitle({ tabId, title: error }),
    chrome.tabs.sendMessage(tabId, { type: 'FLOAT_ERROR', error })
  ]);
}
chrome.action.onClicked.addListener(tab => {
  if (!tab.id) return;
  if (!isPlex(tab.url)) { report(tab.id, 'Open Plex Web and start a video first.'); return; }
  chrome.scripting.executeScript({
    target: { tabId: tab.id }, world: 'ISOLATED', files: ['pip.js', 'activate.js']
  }).then(async results => {
    const result = results.find(f => f.frameId === 0)?.result;
    if (result?.ok) { if (!result.pending) await setState(tab.id, !!result.popped); }
    else await report(tab.id, result?.error || 'Refresh Plex and try Float again.');
  }).catch(() => report(tab.id, 'Refresh Plex, then use the Float button over the video.'));
});
chrome.runtime.onMessage.addListener((message, sender) => {
  if (!sender.tab?.id || sender.frameId !== 0 || !isPlex(sender.url)) return false;
  if (message?.type === 'FLOAT_PIP_STATE' && typeof message.popped === 'boolean')
    setState(sender.tab.id, message.popped).catch(() => {});
  return false;
});
