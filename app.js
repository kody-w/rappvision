const REGISTRY_URL = new URL('channels.json', window.location.href).href;

const state = {
  channels: [],
  videos: [],
  failures: []
};

const $ = (id) => document.getElementById(id);
const page = document.body.dataset.page;

init().catch((error) => {
  console.error('rappvision fatal render error', error);
  setStatus('Something went wrong while rendering. Try refreshing the page.');
  showNotice('The page caught an unexpected error instead of going blank.');
  showEmpty(true);
});

async function init() {
  setStatus('Loading channel registry…');
  await loadAllChannels();
  renderFailureNotes();

  if (page === 'index') renderIndex();
  if (page === 'watch') renderWatch();
  if (page === 'channel') renderChannel();
}

async function loadAllChannels() {
  let registry;
  try {
    const response = await fetch(REGISTRY_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error(`registry returned ${response.status}`);
    registry = await response.json();
  } catch (error) {
    state.failures.push({ label: 'registry', reason: error.message || 'network error' });
    setStatus('Channel registry unreachable.');
    return;
  }

  const entries = Array.isArray(registry.channels) ? registry.channels : [];
  if (!entries.length) {
    setStatus('No channels are registered yet.');
    return;
  }

  const results = await Promise.allSettled(entries.map(loadChannel));
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      state.channels.push(result.value.channel);
      state.videos.push(...result.value.videos);
    } else if (result.status === 'rejected') {
      state.failures.push(result.reason);
    }
  }
}

async function loadChannel(entry) {
  const owner = cleanPart(entry.owner);
  const repo = cleanPart(entry.repo);
  const ref = cleanPart(entry.ref || 'main');
  const label = [owner, repo, ref].filter(Boolean).join('/');
  if (!owner || !repo || !ref) throw { label: label || 'unknown channel', reason: 'registry entry missing owner, repo, or ref' };

  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/channel.json`;
  let data;
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`channel.json returned ${response.status}`);
    data = await response.json();
  } catch (error) {
    throw { label, reason: error.message || 'CORS or network error' };
  }

  const validation = validateChannel(data);
  if (validation) throw { label, reason: validation };

  const channel = {
    slug: data.slug,
    title: data.title,
    description: data.description || '',
    owner,
    repo,
    ref,
    home: data.home || `https://github.com/${owner}/${repo}`,
    baseUrl: data.baseUrl || `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/`
  };

  const videos = data.videos.map((video) => normalizeVideo(video, channel)).filter(Boolean);
  return { channel, videos };
}

function validateChannel(data) {
  if (!data || typeof data !== 'object') return 'malformed JSON root';
  if (!data.slug || typeof data.slug !== 'string') return 'missing string slug';
  if (!data.title || typeof data.title !== 'string') return 'missing string title';
  if (!Array.isArray(data.videos)) return 'missing videos array';
  return '';
}

function normalizeVideo(video, channel) {
  if (!video || typeof video !== 'object' || !video.id || !video.title) return null;
  const status = video.status || (video.src ? 'published' : 'planned');
  return {
    id: String(video.id),
    title: String(video.title),
    description: video.description ? String(video.description) : '',
    duration: video.duration ? String(video.duration) : '',
    poster: video.poster ? absolutize(video.poster, channel.baseUrl) : '',
    src: video.src ? absolutize(video.src, channel.baseUrl) : '',
    status,
    channel
  };
}

function renderIndex() {
  populateChannelFilter();
  const search = $('searchInput');
  const filter = $('channelFilter');
  const rerender = () => {
    const q = search.value.trim().toLowerCase();
    const selected = filter.value;
    const videos = state.videos.filter((video) => {
      const matchesChannel = selected === 'all' || video.channel.slug === selected;
      const haystack = `${video.title} ${video.description} ${video.channel.title} ${video.channel.slug}`.toLowerCase();
      return matchesChannel && (!q || haystack.includes(q));
    });
    renderGrid(videos);
    setStatus(summaryText(videos.length));
  };
  search.addEventListener('input', rerender);
  filter.addEventListener('change', rerender);
  rerender();
}

function renderWatch() {
  const key = new URLSearchParams(window.location.search).get('v') || '';
  const [channelSlug, videoId] = key.split('/');
  const video = state.videos.find((item) => item.channel.slug === channelSlug && item.id === videoId);
  if (!video || video.status !== 'published' || !video.src) {
    setStatus('Video unavailable.');
    showEmpty(true);
    return;
  }

  $('watchLayout').classList.remove('hidden');
  $('playerShell').innerHTML = `<video controls playsinline preload="metadata" poster="${escapeAttr(video.poster)}" src="${escapeAttr(video.src)}"></video>`;
  $('watchChannel').textContent = video.channel.title;
  $('watchTitle').textContent = video.title;
  $('watchDescription').textContent = video.description || 'No description provided.';
  $('watchMeta').textContent = `${video.duration || 'duration unknown'} · ${video.channel.owner}/${video.channel.repo}`;
  const more = state.videos.filter((item) => item.channel.slug === video.channel.slug && item.id !== video.id).slice(0, 6);
  renderMiniList(more);
  setStatus('Ready to watch.');
}

function renderChannel() {
  const slug = new URLSearchParams(window.location.search).get('c') || '';
  const channel = state.channels.find((item) => item.slug === slug);
  if (!channel) {
    setStatus('Channel unavailable.');
    showEmpty(true);
    return;
  }

  const videos = state.videos.filter((video) => video.channel.slug === slug);
  $('channelHero').classList.remove('hidden');
  $('channelSlug').textContent = channel.slug;
  $('channelTitle').textContent = channel.title;
  $('channelDescription').textContent = channel.description || 'No channel description provided.';
  $('channelMeta').textContent = `${channel.owner}/${channel.repo} · ${videos.length} ${videos.length === 1 ? 'item' : 'items'}`;
  renderGrid(videos);
  setStatus(summaryText(videos.length));
}

function populateChannelFilter() {
  const filter = $('channelFilter');
  for (const channel of state.channels) {
    const option = document.createElement('option');
    option.value = channel.slug;
    option.textContent = channel.title;
    filter.appendChild(option);
  }
}

function renderGrid(videos) {
  const grid = $('videoGrid');
  grid.innerHTML = '';
  showEmpty(videos.length === 0);
  for (const video of videos) grid.appendChild(videoCard(video));
}

function videoCard(video) {
  const article = document.createElement('article');
  article.className = 'video-card';
  const playable = video.status === 'published' && video.src;
  const media = playable
    ? `<a class="thumb-link" href="watch.html?v=${encodeURIComponent(video.channel.slug + '/' + video.id)}">${posterImg(video)}<span class="duration">${escapeHtml(video.duration || 'video')}</span></a>`
    : `<div class="thumb-placeholder">${posterImg(video)}<span class="planned-badge">planned</span></div>`;
  article.innerHTML = `${media}<div class="card-body"><p class="eyebrow"><a href="channel.html?c=${encodeURIComponent(video.channel.slug)}">${escapeHtml(video.channel.title)}</a></p><h3>${playable ? `<a class="card-title" href="watch.html?v=${encodeURIComponent(video.channel.slug + '/' + video.id)}">${escapeHtml(video.title)}</a>` : escapeHtml(video.title)}</h3><p>${escapeHtml(video.description || 'No description provided.')}</p><p class="meta-row">${escapeHtml(video.duration || 'duration unknown')} · ${escapeHtml(video.channel.owner + '/' + video.channel.repo)}</p></div>`;
  return article;
}

function renderMiniList(videos) {
  const list = $('moreList');
  list.innerHTML = '';
  if (!videos.length) {
    list.innerHTML = '<p class="meta-row">No other videos from this channel yet.</p>';
    return;
  }
  for (const video of videos) {
    const row = document.createElement('div');
    row.className = 'mini-card';
    const playable = video.status === 'published' && video.src;
    row.innerHTML = `${video.poster ? `<img src="${escapeAttr(video.poster)}" alt="">` : '<div class="mini-thumb"></div>'}<div>${playable ? `<a href="watch.html?v=${encodeURIComponent(video.channel.slug + '/' + video.id)}">${escapeHtml(video.title)}</a>` : `<span>${escapeHtml(video.title)} (planned)</span>`}<p class="meta-row">${escapeHtml(video.duration || 'duration unknown')}</p></div>`;
    list.appendChild(row);
  }
}

function posterImg(video) {
  return video.poster ? `<img src="${escapeAttr(video.poster)}" alt="" loading="lazy">` : '';
}

function renderFailureNotes() {
  if (!state.failures.length) return;
  const count = state.failures.length;
  showNotice(`${count} channel${count === 1 ? '' : 's'} unreachable or invalid; skipped without stopping the page.`);
  for (const failure of state.failures.slice(0, 4)) showNotice(`${failure.label || 'channel'}: ${failure.reason || 'unreachable'}`);
}

function showNotice(message) {
  const list = $('noticeList');
  if (!list) return;
  const note = document.createElement('div');
  note.className = 'notice';
  note.textContent = message;
  list.appendChild(note);
}

function setStatus(message) {
  const el = $('statusLine');
  if (el) el.textContent = message;
}

function showEmpty(show) {
  const empty = $('emptyState');
  if (empty) empty.classList.toggle('hidden', !show);
}

function summaryText(count) {
  const channelText = `${state.channels.length} ${state.channels.length === 1 ? 'channel' : 'channels'} loaded`;
  const videoText = `${count} ${count === 1 ? 'item' : 'items'} shown`;
  return `${channelText}; ${videoText}.`;
}

function absolutize(value, baseUrl) {
  try { return new URL(value, baseUrl).href; } catch { return ''; }
}

function cleanPart(value) {
  return typeof value === 'string' ? value.trim().replace(/^\/+|\/+$/g, '') : '';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/'/g, '&#39;');
}
