// Start Up Notch — selective Rust bridge for the Dalu island engine.
(function () {
  'use strict';
  if (window.pywebview && window.pywebview.api) return; // real backend present
  var T = function () { return window.__TAURI__ || null; };
  var STORE_KEY = 'startup.notch.island.v1';
  var RESET_GENERATION_KEY = 'startup.notch.dalu-reset-generation';
  var MEDIA_LYRICS_KEY = 'startup.notch.media-lyrics.v1';
  var LOCAL_ONLY_SETTINGS = ['captureSeconds', 'hkCapture', 'linkFileDir', 'tabHint'];
  var mediaLyricsSettings = readMediaLyricsSettings();
  var mediaSnapshot = { sessions: [], selected: null };
  var mediaVolume = { level: 50, muted: false };
  var mediaListeners = null;
  var mediaListenerAttempts = 0;
  var mediaRefreshSent = false;
  var lyricCache = new Map();
  var lyricRequestKey = '';
  var lyricRetryAt = 0;
  var lyricLookupPending = false;
  var lyricData = null;
  var lyricVersion = 0;
  var lyricRequestId = 0;
  var shellListeners = null;
  var shellListenerAttempts = 0;
  var shelfItems = [];
  var activeDropToken = null;
  var dropInFlightToken = null;

  function invoke(command, args) {
    var t = T();
    if (!t || !t.core || !t.core.invoke) {
      return Promise.reject(new Error('[notch] Tauri command is unavailable: ' + command));
    }
    return t.core.invoke(command, args);
  }

  function readMediaLyricsSettings() {
    try {
      var value = JSON.parse(window.localStorage.getItem(MEDIA_LYRICS_KEY) || '{}');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch (error) {
      console.error('[notch] Could not read media/lyrics settings:', error);
      return {};
    }
  }

  function applyRustSettings(settings, notifyLyrics) {
    var source = settings || {};
    var dalu = source.dalu_prefs || {};
    var preferences = Object.assign({}, source, dalu.settings || {});
    delete preferences.dalu_prefs;
    if (preferences.notify) {
      preferences.notify = Object.assign({}, source.notify || {}, preferences.notify);
    }
    if (notifyLyrics) {
      Object.keys(preferences).forEach(function (key) {
        if (key === 'notify') {
          mediaLyricsSettings.notify = Object.assign({}, mediaLyricsSettings.notify || {}, preferences.notify);
        } else {
          mediaLyricsSettings[key] = preferences[key];
        }
      });
    }
    return {
      settings: preferences,
      pomo: dalu.pomo || {},
      water: dalu.water || {}
    };
  }

  function isCider(track) {
    return /cider/i.test(String(track && track.source || ''));
  }

  function selectedTrack() {
    if (mediaLyricsSettings.smtcOn === false) return null;
    var rows = mediaSnapshot.sessions || [];
    var playing = rows.filter(function (row) { return row.playing; });
    if (mediaLyricsSettings.mediaPriority === 'cider') {
      return playing.find(isCider) || rows.find(isCider) ||
        rows.find(function (row) { return row.id === mediaSnapshot.selected; }) ||
        playing[0] || rows[0] || null;
    }
    if (mediaLyricsSettings.mediaPriority === 'other') {
      return playing.find(function (row) { return !isCider(row); }) ||
        rows.find(function (row) { return !isCider(row); }) ||
        rows.find(function (row) { return row.id === mediaSnapshot.selected; }) ||
        playing[0] || rows[0] || null;
    }
    return rows.find(function (row) { return row.id === mediaSnapshot.selected; }) ||
      playing[0] || rows[0] || null;
  }

  function lyricTimestamp(value) {
    var match = /^(?:(\d{1,3}):)?(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?$/.exec(value);
    if (!match) return null;
    var hours = match[1] ? Number(match[1]) : 0;
    var minutes = Number(match[2]);
    var seconds = Number(match[3]);
    if (seconds >= 60 || (match[1] && minutes >= 60)) return null;
    var fraction = match[4] || '';
    return hours * 3600 + minutes * 60 + seconds +
      (fraction ? Number(fraction) / Math.pow(10, fraction.length) : 0);
  }

  function parseTimedLyrics(source, duration) {
    var text = String(source || '');
    var offsetMatch = /\[\s*offset\s*:\s*([+-]?\d+)\s*\]/i.exec(text);
    var offset = offsetMatch ? Number(offsetMatch[1]) / 1000 : 0;
    var rows = [];
    var lineTime = /\[((?:\d{1,3}:)?\d{1,3}:\d{2}(?:[.:]\d{1,3})?)\]/g;
    var wordTime = /<((?:\d{1,3}:)?\d{1,3}:\d{2}(?:[.:]\d{1,3})?)>/g;

    text.split(/\r?\n/).forEach(function (raw) {
      if (/^\s*\[(?:ar|al|au|by|re|ti|ve|length|tool|offset)\s*:/i.test(raw)) return;
      var lineMatches = Array.from(raw.matchAll(lineTime));
      var wordMatches = Array.from(raw.matchAll(wordTime));
      var words = wordMatches.map(function (match, index) {
        var start = lyricTimestamp(match[1]);
        var endOfTag = match.index + match[0].length;
        var next = wordMatches[index + 1];
        var chunk = raw.slice(endOfTag, next ? next.index : raw.length);
        var wordText = chunk.trim();
        return start === null || !wordText ? null : {
          start: Math.max(0, start + offset),
          end: 0,
          text: wordText,
          space: /\s$/.test(chunk)
        };
      }).filter(Boolean);
      var clean = raw.replace(lineTime, '').replace(wordTime, '').trim();
      if (!clean) return;

      var starts = lineMatches.map(function (match) {
        return lyricTimestamp(match[1]);
      }).filter(function (start) { return start !== null; });
      if (!starts.length && words.length) starts.push(words[0].start - offset);
      starts.forEach(function (start) {
        rows.push({
          start: Math.max(0, start + offset),
          text: clean,
          words: words.length ? words.map(function (word) {
            return { start: word.start, end: word.end, text: word.text, space: word.space };
          }) : null
        });
      });
    });

    rows.sort(function (a, b) { return a.start - b.start; });
    return rows.map(function (row, index) {
      var next = rows[index + 1];
      var end = next ? Math.max(row.start + 0.01, next.start) : Math.max(row.start + 2, duration || 0);
      var line = { start: row.start, end: end, text: row.text };
      if (row.words) {
        line.words = row.words.map(function (word, wordIndex) {
          var nextWord = row.words[wordIndex + 1];
          return {
            start: word.start,
            end: nextWord && nextWord.start > word.start
              ? nextWord.start
              : Math.max(word.start + 0.01, end),
            text: word.text,
            space: word.space
          };
        });
      }
      return line;
    });
  }

  function parseLyrics(payload, duration) {
    if (!payload || typeof payload !== 'object') return { lines: [], unsynced: true };
    var synced = typeof payload.syncedLyrics === 'string' ? payload.syncedLyrics : '';
    var lines = parseTimedLyrics(synced, duration);
    if (lines.length) return {
      source: payload.source || 'LRCLIB',
      timingType: 'Line',
      lines: lines,
      unsynced: false
    };

    var plain = typeof payload.plainLyrics === 'string' ? payload.plainLyrics : synced;
    lines = parseTimedLyrics(plain, duration);
    if (lines.length) return {
      source: payload.source || 'LRCLIB',
      timingType: 'Line',
      lines: lines,
      unsynced: false
    };
    var rows = plain.split(/\r?\n/).map(function (text) {
      return text.replace(/<[^>]*>/g, '').trim();
    }).filter(Boolean);
    return {
      source: payload.source || 'LRCLIB',
      timingType: 'Line',
      lines: rows.map(function (text) { return { start: 0, end: 0, text: text }; }),
      unsynced: true
    };
  }

  function requestLyricsJson(url) {
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 8000);
    return fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal
    }).then(function (response) {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error('LRCLIB returned HTTP ' + response.status);
      return response.json();
    }).finally(function () {
      clearTimeout(timeout);
    });
  }

  function parseNeteaseYrc(source) {
    var lines = [];
    String(source || '').split(/\r?\n/).forEach(function (raw) {
      var lineMatch = /^\[(\d+),(\d+)\](.*)$/.exec(raw.trim());
      if (!lineMatch) return;
      var body = lineMatch[3];
      var marks = Array.from(body.matchAll(/\((\d+),(\d+),-?\d+\)/g));
      var words = [];
      marks.forEach(function (mark, index) {
        var end = marks[index + 1] ? marks[index + 1].index : body.length;
        var text = body.slice(mark.index + mark[0].length, end).trim();
        if (!text) return;
        var start = Number(mark[1]) / 1000;
        words.push({
          start: start,
          end: start + Number(mark[2]) / 1000,
          text: text,
          space: true
        });
      });
      if (!words.length) return;
      lines.push({
        start: Number(lineMatch[1]) / 1000,
        end: (Number(lineMatch[1]) + Number(lineMatch[2])) / 1000,
        text: words.map(function (word) { return word.text; }).join(' ').trim(),
        words: words
      });
    });
    return lines.sort(function (a, b) { return a.start - b.start; });
  }

  function fetchNetease(track) {
    var title = String(track && track.title || '').trim();
    var artist = String(track && track.artist || '').trim();
    var queries = [];
    if (title && artist) queries.push(title + ' ' + artist);
    if (title) queries.push(title);
    var duration = Math.max(0, Number(track.duration_ms) || 0) / 1000;
    var searchOne = function (query) {
      var params = new URLSearchParams({ s: query, type: '1', limit: '20', offset: '0' });
      return requestLyricsJson('https://music.163.com/api/search/get?' + params.toString()).then(function (result) {
        if (!result || !result.result || !Array.isArray(result.result.songs)) return null;
        var candidates = result.result.songs.map(function (song) {
          var songTitle = normalizeLyricsMatch(song.name);
          var artists = (song.artists || song.ar || []).map(function (row) { return normalizeLyricsMatch(row.name); }).join(' ');
          var candidateDuration = (song.duration || song.dt || 0) / 1000;
          var titleMatch = normalizeLyricsMatch(title);
          var artistMatch = normalizeLyricsMatch(artist);
          var titleScore = songTitle === titleMatch ? 1 : (titleMatch && songTitle.includes(titleMatch) ? 0.8 : 0);
          var artistScore = artistMatch ? (artists.includes(artistMatch) ? 1 : 0.2) : 0.6;
          var durationScore = duration && candidateDuration && Math.abs(duration - candidateDuration) <= 4 ? 0.2 : 0;
          return { score: titleScore * 0.55 + artistScore * 0.35 + durationScore, song: song };
        }).sort(function (a, b) { return b.score - a.score; });
        var chosen = candidates.find(function (candidate) { return candidate.score >= 0.6; });
        if (!chosen) return null;
        var lyricParams = new URLSearchParams({
          id: String(chosen.song.id),
          lv: '-1', kv: '-1', tv: '-1', yv: '-1'
        });
        return requestLyricsJson('https://music.163.com/api/song/lyric?' + lyricParams.toString()).then(function (lyrics) {
          if (!lyrics || typeof lyrics !== 'object') return null;
          var yrc = lyrics.yrc && typeof lyrics.yrc.lyric === 'string' ? lyrics.yrc.lyric : '';
          var wordLines = parseNeteaseYrc(yrc);
          if (wordLines.length) return { source: 'NetEase', timingType: 'Word', lines: wordLines };
          var lrc = lyrics.lrc && typeof lyrics.lrc.lyric === 'string' ? lyrics.lrc.lyric : '';
          var lineRows = parseTimedLyrics(lrc, duration);
          if (lineRows.length) return { source: 'NetEase', timingType: 'Line', lines: lineRows };
          var plain = lyrics.lrc && typeof lyrics.lrc.lyric === 'string' ? lyrics.lrc.lyric : '';
          var plainRows = parseLyrics({ plainLyrics: plain }, duration).lines;
          return plainRows.length ? { source: 'NetEase', timingType: 'Line', lines: plainRows, unsynced: true } : null;
        });
      });
    };
    return queries.reduce(function (chain, query) {
      return chain.then(function (found) { return found || searchOne(query); });
    }, Promise.resolve(null));
  }

  function normalizeLyricsMatch(value) {
    return String(value || '').normalize('NFD').replace(/\p{M}/gu, '')
      .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function normalizeLyricsTitle(value) {
    return normalizeLyricsMatch(String(value || '')
      .replace(/\s*[\[(](?:feat\.?|ft\.?|featuring|remaster(?:ed)?|radio edit|official (?:audio|video)|lyrics?(?: video)?)[^\])]*[\])]/gi, '')
      .replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/i, ''));
  }

  function fetchLyrics(track) {
    var ciderPromise = isCider(track)
      ? (function () {
      var t = T();
      if (t && t.core && t.core.invoke) {
        return t.core.invoke('cider_lyrics', {}).then(function (payload) {
          if (payload && Array.isArray(payload.lines) && payload.lines.length) return payload;
          return null;
        }).catch(function () { return null; });
      }
          return Promise.resolve(null);
        })()
      : Promise.resolve(null);
    var neteasePromise = mediaLyricsSettings.extNetease !== false
      ? fetchNetease(track).catch(function (error) {
          console.warn('[notch] NetEase lyrics lookup failed:', error);
          return null;
        })
      : Promise.resolve(null);

    var duration = Math.max(0, Number(track.duration_ms) || 0) / 1000;
    var lrclibPromise = mediaLyricsSettings.extLrclib !== false
      ? (function () {
          var cleanTitle = normalizeLyricsTitle(track.title);
          var searchTerms = [];
          var addTerm = function (value) { if (value && !searchTerms.includes(value)) searchTerms.push(value); };
          addTerm(track.title);
          addTerm(cleanTitle);
          addTerm([track.title, track.artist || ''].filter(Boolean).join(' '));
          addTerm(cleanTitle + (track.artist ? ' ' + track.artist : ''));
          var exactParams = new URLSearchParams({
            track_name: track.title,
            artist_name: track.artist || ''
          });
          if (duration > 0) exactParams.set('duration', String(Math.round(duration)));
          return requestLyricsJson('https://lrclib.net/api/get?' + exactParams.toString()).then(function (exact) {
            if (exact && (exact.syncedLyrics || exact.plainLyrics)) return exact;
            return searchTerms.reduce(function (chain, term) {
              return chain.then(function (found) {
                if (found) return found;
                var query = new URLSearchParams({ q: term });
                return requestLyricsJson('https://lrclib.net/api/search?' + query.toString()).then(function (rows) {
                  if (!Array.isArray(rows)) return null;
                  var title = normalizeLyricsMatch(track.title);
                  var titleKey = normalizeLyricsTitle(track.title);
                  var artist = normalizeLyricsMatch(track.artist);
                  var latinTitle = /^[\x00-\x7F]*$/.test(track.title);
                  var matches = rows.filter(function (row) {
                    var rowTitle = normalizeLyricsMatch(row.trackName);
                    return title && (rowTitle === title ||
                      (titleKey && normalizeLyricsTitle(row.trackName) === titleKey) ||
                      rowTitle.includes(title) || title.includes(rowTitle));
                  }).filter(function (row) {
                    return !!(String(row.syncedLyrics || '').trim() || String(row.plainLyrics || '').trim()) &&
                      !row.instrumental &&
                      (!duration || !row.duration || Math.abs(duration - Number(row.duration)) <= 8);
                  });
                  matches.sort(function (a, b) {
                    var aText = String(a.syncedLyrics || a.plainLyrics || '');
                    var bText = String(b.syncedLyrics || b.plainLyrics || '');
                    var aLatin = latinTitle ? (/[A-Za-z]/.test(aText) && !/[\u0900-\u097F\u0600-\u06FF]/.test(aText) ? 1 : 0) : 0;
                    var bLatin = latinTitle ? (/[A-Za-z]/.test(bText) && !/[\u0900-\u097F\u0600-\u06FF]/.test(bText) ? 1 : 0) : 0;
                    var artistScore = function (row) {
                      return !artist || normalizeLyricsMatch(row.artistName) === artist ? 1 : 0.5;
                    };
                    var durationScore = function (row) {
                      return duration && row.duration ? -Math.abs(duration - Number(row.duration)) : 0;
                    };
                    return (bLatin - aLatin) || (artistScore(b) - artistScore(a)) ||
                      (durationScore(b) - durationScore(a));
                  });
                  return matches[0] || null;
                }).catch(function () { return null; });
              });
            }, Promise.resolve(null));
          }).catch(function () { return null; });
        })()
      : Promise.resolve(null);

    return Promise.all([ciderPromise, neteasePromise, lrclibPromise]).then(function (results) {
      var cider = results[0];
      var netease = results[1];
      var lrclib = results[2];
      if (cider) return cider;
      if (netease && lrclib) {
        var neteaseSynced = netease.timingType === 'Word' || netease.timingType === 'Line';
        var lrclibSynced = lrclib.syncedLyrics || lrclib.hasWordSync;
        return neteaseSynced && !lrclibSynced ? netease : parseLyrics(lrclib, duration);
      }
      if (netease) return netease;
      if (lrclib) return parseLyrics(lrclib, duration);
      return null;
    });
  }

  function ensureLyrics(track) {
    var enabled = mediaLyricsSettings.lyricsOn !== false &&
      mediaLyricsSettings.extLyrics !== false &&
      mediaLyricsSettings.smtcOn !== false;
    var trackKey = track && track.title
      ? [track.id, track.title, track.artist || '', track.duration_ms || 0].join('\u001f')
      : '';
    var requestKey = trackKey + (enabled ? '\u001flookup' : '\u001fdisabled');
    if (requestKey !== lyricRequestKey) {
      lyricRequestKey = requestKey;
      lyricRetryAt = 0;
      lyricLookupPending = false;
      lyricData = null;
      lyricVersion += 1;
    } else if (lyricLookupPending || Date.now() < lyricRetryAt ||
        (lyricData && lyricData.lines.length)) {
      return;
    }
    var requestId = ++lyricRequestId;
    if (!trackKey) return;
    if (!enabled) {
      lyricData = { lines: [], unsynced: true };
      lyricVersion += 1;
      return;
    }
    if (lyricCache.has(trackKey)) {
      lyricData = lyricCache.get(trackKey);
      lyricVersion += 1;
      return;
    }
    lyricLookupPending = true;
    fetchLyrics(track).then(function (payload) {
      if (requestId !== lyricRequestId) return;
      lyricData = payload && Array.isArray(payload.lines)
        ? payload
        : parseLyrics(payload, Math.max(0, Number(track.duration_ms) || 0) / 1000);
      lyricLookupPending = false;
      if (lyricData.lines.length) {
        lyricCache.set(trackKey, lyricData);
        lyricRetryAt = 0;
      } else {
        lyricRetryAt = Date.now() + 300000;
      }
      lyricVersion += 1;
    }).catch(function (error) {
      if (requestId !== lyricRequestId) return;
      console.warn('[notch] Lyrics lookup failed:', error);
      lyricData = { lines: [], unsynced: true };
      lyricLookupPending = false;
      lyricRetryAt = Date.now() + 30000;
      lyricVersion += 1;
    });
  }

  function ensureMediaListeners() {
    if (mediaListeners) return mediaListeners;
    var t = T();
    if (!t || !t.event || !t.event.listen) {
      return Promise.reject(new Error('[notch] Tauri media events are unavailable'));
    }
    var registrations = [
      function () { return t.event.listen('media:state', function (event) {
        var payload = event && event.payload;
        if (payload && Array.isArray(payload.sessions)) mediaSnapshot = payload;
      }); },
      function () { return t.event.listen('media:volume', function (event) {
        var payload = event && event.payload;
        if (payload && isFinite(Number(payload.level))) {
          mediaVolume = {
            level: Math.max(0, Math.min(100, Number(payload.level))),
            muted: !!payload.muted
          };
          window.dispatchEvent(new CustomEvent('startup:media-volume', {
            detail: {
              value: mediaVolume.level / 100,
              muted: mediaVolume.muted
            }
          }));
        }
      }); },
      function () { return t.event.listen('startup:media-lyrics-settings', function (event) {
        var patch = event && event.payload;
        if (!patch || typeof patch !== 'object') return;
        Object.keys(patch).forEach(function (key) {
          if (key === 'notify') {
            mediaLyricsSettings.notify = Object.assign({}, mediaLyricsSettings.notify || {}, patch.notify);
          } else {
            mediaLyricsSettings[key] = patch[key];
          }
        });
        if (typeof window.applyPrefPatch === 'function') window.applyPrefPatch({ settings: patch });
        ensureLyrics(selectedTrack());
      }); },
      function () { return t.event.listen('startup:media-lyrics-clear', function (event) {
        var payload = event && event.payload;
        var removed = lyricCache.size;
        lyricCache.clear();
        lyricRequestKey = '';
        lyricRetryAt = 0;
        lyricLookupPending = false;
        ensureLyrics(selectedTrack());
        if (payload && payload.replyEvent && T().event.emit) {
          T().event.emit(payload.replyEvent, { removed: removed }).catch(function (error) {
            console.error('[notch] Could not acknowledge lyric-cache clearing:', error);
          });
        }
      }); },
      function () { return t.event.listen('media:toggle', function () {
        if (mediaLyricsSettings.mediaKeys !== false) {
          window.dispatchEvent(new CustomEvent('startup:media-key'));
        }
      }); }
    ];
    mediaListeners = Promise.allSettled(registrations.map(function (register) {
      return Promise.resolve().then(register);
    })).then(function (results) {
      var failed = results.find(function (result) { return result.status === 'rejected'; });
      if (failed) {
        results.forEach(function (result) {
          if (result.status === 'fulfilled' && typeof result.value === 'function') {
            try { result.value(); } catch (error) {
              console.error('[notch] Could not roll back a media listener:', error);
            }
          }
        });
        mediaListeners = null;
        throw failed.reason;
      }
      return results;
    });
    return mediaListeners;
  }

  function requestMediaRefresh() {
    if (mediaRefreshSent || !T()) return Promise.resolve();
    return invoke('media_action', { command: { action: 'refresh' }, sessionId: null })
      .then(function () { mediaRefreshSent = true; });
  }

  function mediaState(lyricsVersion) {
    var track = selectedTrack();
    var rows = mediaLyricsSettings.smtcOn === false ? [] : (mediaSnapshot.sessions || []);
    ensureLyrics(track);
    var selected = track ? String(track.id) : '';
    var currentTime = track ? Math.max(0, Number(track.position_ms) || 0) / 1000 : 0;
    var rate = track ? Number(track.playback_rate) : 1;
    var playbackRate = isFinite(rate) && rate > 0 ? Math.min(rate, 4) : 1;
    if (track && track.playing) {
      var updatedAt = Number(track.last_updated_ms) || 0;
      if (updatedAt > 0) {
        var age = Math.max(0, Math.min(30000, Date.now() - updatedAt)) / 1000;
        currentTime += age * playbackRate;
      }
    }
    if (track && Number(track.duration_ms) > 0) {
      currentTime = Math.min(currentTime, Number(track.duration_ms) / 1000);
    }
    var result = {
      isPlaying: !!(track && track.playing),
      duration: track ? Math.max(0, Number(track.duration_ms) || 0) / 1000 : 0,
      currentTime: currentTime,
      playbackRate: playbackRate,
      title: track ? track.title || '' : '',
      artist: track ? track.artist || '' : '',
      album: track ? track.album || '' : '',
      artworkUrl: track && track.art || '',
      trackId: selected,
      repeat: track && track.repeat === 'off' ? 'none' : (track && track.repeat || 'none'),
      shuffle: !!(track && track.shuffle === 'on'),
      canMode: !!(track && track.can_shuffle && track.can_repeat),
      posRev: track ? Number(track.last_updated_ms) || 0 : 0,
      posFrozen: !!(track && !track.playing),
      lyricsVersion: lyricVersion,
      source: selected,
      appName: track ? track.source || '' : '',
      sources: rows.map(function (row) {
        return { id: String(row.id), name: row.source || 'Media player' };
      })
    };
    if (Number(lyricsVersion) !== lyricVersion) result.lyrics = lyricData;
    return result;
  }

  function mediaCommand(action, value) {
    var command = { action: action };
    if (value !== undefined) command.value = value;
    var track = selectedTrack();
    return invoke('media_action', {
      command: command,
      sessionId: track ? track.id : null
    });
  }

  function bridgeMediaAction(action, argument) {
    var track = selectedTrack();
    if (!T()) return Promise.resolve(null);
    if (action === 'toggle' || action === 'play') return mediaCommand('play');
    if (action === 'next' || action === 'prev') return mediaCommand(action);
    if (action === 'seek') {
      var seconds = Number(argument);
      if (!isFinite(seconds)) return Promise.reject(new Error('[notch] Invalid media seek position'));
      return mediaCommand('seek', Math.round(seconds * 1000));
    }
    if (action === 'shuffle') {
      if (track && typeof argument === 'boolean' &&
          argument === (track.shuffle === 'on')) return Promise.resolve(null);
      return mediaCommand('shuffle');
    }
    if (action === 'repeat') {
      var wanted = argument === 'none' ? 'off' : argument;
      if (track && wanted && wanted === track.repeat) return Promise.resolve(null);
      return mediaCommand('loop');
    }
    return Promise.reject(new Error('[notch] Unsupported media action: ' + action));
  }

  function listShelf() {
    if (!T()) return Promise.resolve([]);
    return invoke('shelf_action', { action: 'list', ids: [] }).then(function (rows) {
      if (!Array.isArray(rows)) throw new Error('[notch] Rust Shelf returned an invalid list');
      shelfItems = rows;
      return rows;
    });
  }

  function syncShelf() {
    return listShelf().then(function (rows) {
      if (typeof store !== 'undefined' && store) {
        store.shelf = rows.map(function (row) { return row.path; }).filter(Boolean);
        if (typeof shelfRefresh === 'function') shelfRefresh();
      }
      return rows;
    });
  }

  function shelfItem(path) {
    return shelfItems.find(function (row) { return row.path === path; });
  }

  function dropZoneAt(payload) {
    var x = Number(payload && payload.x);
    var y = Number(payload && payload.y);
    var element = isFinite(x) && isFinite(y) ? document.elementFromPoint(x, y) : null;
    if (element && element.closest && (element.closest('#shPhone') || element.closest('#phDrop'))) {
      return 'send_to_phone';
    }
    if (element && element.closest && element.closest('#shZone')) return 'shelf';
    if (typeof page !== 'undefined' && page === 'phone' &&
        document.body.classList.contains('phone-drop')) return 'send_to_phone';
    return '';
  }

  function markDropZone(target) {
    var shelf = document.getElementById('shZone');
    var shelfPhone = document.getElementById('shPhone');
    var phone = document.getElementById('phDrop');
    if (shelf) shelf.classList.toggle('over', target === 'shelf');
    if (shelfPhone) shelfPhone.classList.toggle('over', target === 'send_to_phone');
    if (phone) phone.classList.toggle('over', target === 'send_to_phone');
  }

  function clearNativeDrop(collapse) {
    document.body.classList.remove('dragging-files', 'phone-drop');
    markDropZone('');
    activeDropToken = null;
    if (collapse && typeof triggerCollapse === 'function') triggerCollapse();
  }

  function handleNativeDrop(event) {
    var payload = event && event.payload;
    if (!payload) return;
    if (payload.phase === 'enter') {
      document.body.classList.add('dragging-files');
      var targets = payload.targets || [];
      var shelfAvailable = targets.some(function (target) { return target.id === 'shelf' && target.enabled; });
      var phoneAvailable = targets.some(function (target) { return target.id === 'send_to_phone' && target.enabled; });
      if (shelfAvailable && typeof tabVisibleId === 'function' && tabVisibleId('shelf')) {
        if (typeof setPage === 'function') setPage('shelf');
        if (typeof triggerExpand === 'function') triggerExpand();
      } else if (phoneAvailable && typeof setPage === 'function') {
        document.body.classList.add('phone-drop');
        setPage('phone');
        if (typeof triggerExpand === 'function') triggerExpand();
      }
      activeDropToken = payload.token || null;
      markDropZone(dropZoneAt(payload));
      return;
    }
    if (payload.phase === 'over') {
      markDropZone(dropZoneAt(payload));
      return;
    }
    if (payload.phase === 'leave') {
      clearNativeDrop(true);
      return;
    }
    if (payload.phase === 'error') {
      clearNativeDrop(false);
      if (payload.message && typeof showToast === 'function') showToast(payload.message);
      return;
    }
    if (payload.phase !== 'drop' || !payload.token) return;
    if (activeDropToken && activeDropToken !== payload.token) return;
    var target = dropZoneAt(payload);
    var available = (payload.targets || []).some(function (item) {
      return item.id === target && item.enabled;
    });
    if (!target || !available) {
      clearNativeDrop(false);
      if (typeof showToast === 'function') showToast('Drop onto the Shelf or Phone target.');
      return;
    }
    if (dropInFlightToken === payload.token) return;
    dropInFlightToken = payload.token;
    activeDropToken = null;
    document.body.classList.remove('dragging-files', 'phone-drop');
    markDropZone('');
    invoke('conversion_drop', { token: payload.token, target: target }).then(function () {
      if (target === 'shelf') {
        return syncShelf().then(function () {
          if (typeof showToast === 'function') {
            showToast(typeof window.t === 'function' ? window.t('shAdded', { n: payload.count || 1 }) : 'Added to Shelf');
          }
        });
      }
      if (typeof showToast === 'function') showToast('Sent to Phone');
    }).catch(function (error) {
      console.error('[notch] native file drop:', error);
      if (typeof showToast === 'function') showToast(error && error.message || 'File drop failed');
    }).then(function () {
      dropInFlightToken = null;
    });
  }

  function bindNativeMedia() {
    ensureMediaListeners().then(requestMediaRefresh).then(function () {
      mediaListenerAttempts = 0;
    }).catch(function (error) {
      if (mediaListenerAttempts++ < 20) {
        setTimeout(bindNativeMedia, 100);
      } else {
        console.error('[notch] media bridge failed after retries:', error);
      }
    });
  }

  function bindNativeShellEvents() {
    var t = T();
    if (!t || !t.event || !t.event.listen || shellListeners) return;
    shellListeners = Promise.all([
      t.event.listen('conversion:drag', handleNativeDrop),
      t.event.listen('settings:updated', function (event) {
        var patch = event && event.payload;
        if (!patch || typeof patch !== 'object') return;
        var merged = applyRustSettings(patch, true);
        if (typeof window.applyPrefPatch === 'function') window.applyPrefPatch(merged);
        ensureLyrics(selectedTrack());
      }),
      t.event.listen('startup:dalu-settings-reset', function (event) {
        var generation = Number(event && event.payload && event.payload.reset_generation);
        if (Number.isSafeInteger(generation) && generation >= 0) {
          window.localStorage.setItem(RESET_GENERATION_KEY, String(generation));
        }
        mediaLyricsSettings = {};
        if (typeof window.applyPrefReset === 'function') window.applyPrefReset();
      }),
      t.event.listen('shelf:changed', function () {
        syncShelf().catch(function (error) { console.error('[notch] Shelf refresh:', error); });
      })
    ]).then(function () {
      return syncShelf().catch(function (error) {
        console.warn('[notch] Shelf unavailable:', error);
      });
    }).catch(function (error) {
      shellListeners = null;
      if (shellListenerAttempts++ < 20) {
        setTimeout(bindNativeShellEvents, 100);
      } else {
        console.error('[notch] native file-drop listeners:', error);
      }
    });
  }
  // The demo reports its painted pill in viewport-local CSS px as
  // {left, right, top, bottom} (targetPillRect); Tauri's shell_geometry takes
  // {x, y, w, h, r} in that same space. A sequence-only call ({seq}) means "make
  // the whole window interactive" in the demo, which maps to the full
  // viewport. Both feed Rust's dwell classifier, which is what actually
  // grants mouse input to the click-through notch.
  function regionOf(r) {
    var x, y, w, h;
    if (r && typeof r === 'object') {
      if (isFinite(+r.left) && isFinite(+r.right) && isFinite(+r.top) && isFinite(+r.bottom) &&
          +r.right > +r.left && +r.bottom > +r.top) {
        x = +r.left; y = +r.top; w = +r.right - +r.left; h = +r.bottom - +r.top;
      } else if (isFinite(+r.x) && isFinite(+r.y) && isFinite(+r.w) && isFinite(+r.h) &&
          +r.w >= 4 && +r.h >= 4) {
        x = +r.x; y = +r.y; w = +r.w; h = +r.h;
      }
    }
    if (!isFinite(x) || !isFinite(y) || !isFinite(w) || !isFinite(h) || w < 4 || h < 4) {
      x = 0; y = 0; w = window.innerWidth; h = window.innerHeight;
    }
    var radius = r && isFinite(+r.r) ? +r.r : 0;
    var topRadius = r && isFinite(+r.topRadius) ? +r.topRadius : 0;
    var ears = r && isFinite(+r.ears) ? +r.ears : 0;
    var angle = r && isFinite(+r.angle) ? +r.angle : 0;
    var shape = r && ['rounded', 'circle', 'squircle'].indexOf(r.shape) !== -1 ? r.shape : 'rounded';
    return {
      shape: shape,
      angle: angle,
      x: x,
      y: y,
      w: w,
      h: h,
      r: radius,
      topRadius: topRadius,
      ears: ears
    };
  }
  function regionsOf(value) {
    var source = Array.isArray(value) ? value :
      (value && Array.isArray(value.regions) ? value.regions : [value]);
    var regions = source.map(regionOf);
    return regions.length ? regions : [regionOf(null)];
  }
  var api = new Proxy({}, {
    get: function (_t, key) {
      // collapse_window/expand_window are the demo's painted-rect report.
      if (key === 'collapse_window' || key === 'expand_window') {
        var expanded = key === 'expand_window';
        return function (r) {
          var t = T();
          if (!t || !t.core) return Promise.resolve(null);
          var regions = regionsOf(r);
          var region = regions[0];
          // A collapsed top sliver is the demo's slim hit line: Rust may use
          // it as the hover-only dwell trigger (never a click target).
          var trigger = (!expanded && region.y === 0 && region.h <= 8) ? region : null;
          return t.core.invoke('shell_geometry', {
            regions: regions,
            expanded: expanded,
            menuOpen: false,
            trigger: trigger,
            compressionEditor: false
          }).catch(function (e) { console.warn('[notch] shell_geometry:', e); });
        };
      }
      if (key === 'open_settings') {
        return function () {
          var t = T();
          if (!t || !t.core || !t.core.invoke) {
            return Promise.reject(new Error('[notch] Tauri settings command is unavailable'));
          }
          return t.core.invoke('shell_action', { action: 'open_settings', enabled: null });
        };
      }
      if (key === 'get_state') {
        return function (lyricsVersion) {
          if (!T()) return Promise.resolve(null);
          return ensureMediaListeners().then(requestMediaRefresh).then(function () {
            return mediaState(lyricsVersion);
          });
        };
      }
      if (key === 'media_action') {
        return bridgeMediaAction;
      }
      if (key === 'set_source') {
        return function (sourceId) {
          var id = Number(sourceId);
          if (!Number.isSafeInteger(id) || id < 0) {
            return Promise.reject(new Error('[notch] Invalid media session'));
          }
          return invoke('media_action', {
            command: { action: 'select', value: id },
            sessionId: null
          }).then(function () { return { status: 'ok' }; });
        };
      }
      if (key === 'mixer_get') {
        return function () {
          if (!T()) return Promise.resolve({ master: { volume: 0.5, muted: false } });
          return ensureMediaListeners().then(requestMediaRefresh).then(function () {
            return { master: { volume: mediaVolume.level / 100, muted: mediaVolume.muted } };
          });
        };
      }
      if (key === 'mixer_set') {
        return function (target, volume, muted) {
          if (target !== 'master') return Promise.reject(new Error('[notch] Unsupported mixer target'));
          if (!T()) return Promise.resolve(null);
          return ensureMediaListeners().then(function () {
            var chain = Promise.resolve();
            var prevLevel = mediaVolume.level;
            var prevMuted = mediaVolume.muted;
            if (volume !== null && volume !== undefined) {
              var level = Math.max(0, Math.min(100, Math.round(Number(volume) * 100)));
              if (!isFinite(level)) return Promise.reject(new Error('[notch] Invalid master volume'));
              mediaVolume.level = level;
              chain = chain.then(function () { return mediaCommand('volume', level); });
            }
            if (muted !== null && muted !== undefined && !!muted !== prevMuted) {
              mediaVolume.muted = !!muted;
              chain = chain.then(function () { return mediaCommand('mute'); });
            }
            return chain.catch(function (error) {
              mediaVolume.level = prevLevel;
              mediaVolume.muted = prevMuted;
              throw error;
            });
          });
        };
      }
      if (key === 'mixer_step') {
        return function (delta) {
          var amount = Number(delta);
          if (!isFinite(amount)) return Promise.reject(new Error('[notch] Invalid volume step'));
          if (!T()) return Promise.resolve(Math.max(0, Math.min(1, 0.5 + amount)));
          return ensureMediaListeners().then(requestMediaRefresh).then(function () {
            var next = Math.max(0, Math.min(1, mediaVolume.level / 100 + amount));
            mediaVolume.level = Math.round(next * 100);
            return mediaCommand('volume', mediaVolume.level).then(function () { return next; });
          });
        };
      }
      if (key === 'mixer_apps') {
        return function () {
          if (!T()) return Promise.resolve({ status: 'ok', apps: [] });
          return invoke('audio_mixer_list').then(function (rows) {
            return {
              status: 'ok',
              apps: rows.map(function (row) {
                return {
                  key: row.session_id,
                  ids: [row.session_id],
                  name: row.name,
                  volume: row.volume,
                  muted: row.muted,
                  active: row.active
                };
              })
            };
          });
        };
      }
      if (key === 'mixer_app_set') {
        return function (ids, volume, muted) {
          if (!T()) return Promise.resolve(null);
          if (!Array.isArray(ids) || !ids.length) {
            return Promise.reject(new Error('[notch] No audio mixer session selected'));
          }
          return ids.reduce(function (chain, id) {
            return chain.then(function () {
              var next = Promise.resolve();
              if (volume !== null && volume !== undefined) {
                next = next.then(function () {
                  return invoke('audio_mixer_set_volume', {
                    sessionId: String(id),
                    volume: Math.max(0, Math.min(1, Number(volume)))
                  });
                });
              }
              if (muted !== null && muted !== undefined) {
                next = next.then(function () {
                  return invoke('audio_mixer_set_mute', { sessionId: String(id), muted: !!muted });
                });
              }
              return next;
            });
          }, Promise.resolve());
        };
      }
      if (key === 'load_data') {
        return function () {
          try {
            var saved = window.localStorage.getItem(STORE_KEY);
            var data = saved ? JSON.parse(saved) : {};
            if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
            delete data.shelf;
            return invoke('settings_get').then(function (settings) {
              if (settings && typeof settings === 'object') {
                var generation = Number(settings.dalu_prefs && settings.dalu_prefs.reset_generation) || 0;
                var previousGeneration = Number(window.localStorage.getItem(RESET_GENERATION_KEY)) || 0;
                if (generation > previousGeneration) {
                  data.settings = {};
                  data.pomo = {};
                  data.water = {};
                  window.localStorage.setItem(RESET_GENERATION_KEY, String(generation));
                }
                var merged = applyRustSettings(settings, true);
                data.settings = Object.assign({}, data.settings || {}, merged.settings);
                data.pomo = Object.assign({}, data.pomo || {}, merged.pomo);
                data.water = Object.assign({}, data.water || {}, merged.water);
              }
              return data;
            });
          } catch (error) {
            return Promise.reject(error);
          }
        };
      }
      if (key === 'save_data') {
        return function (data) {
          var saved = Object.assign({}, data || {});
          delete saved.shelf;
          try {
            window.localStorage.setItem(STORE_KEY, JSON.stringify(saved));
          } catch (error) {
            return Promise.reject(error);
          }
          if (!T()) return Promise.resolve({ status: 'ok' });
          var preferences = { settings: {}, pomo: {}, water: {} };
          Object.keys(saved.settings || {}).forEach(function (name) {
            if (RUST_SETTINGS_KEYS.indexOf(name) < 0 && LOCAL_ONLY_SETTINGS.indexOf(name) < 0) {
              preferences.settings[name] = saved.settings[name];
            }
          });
          ['focusMin', 'breakMin'].forEach(function (name) {
            if (saved.pomo && Object.prototype.hasOwnProperty.call(saved.pomo, name)) {
              preferences.pomo[name] = saved.pomo[name];
            }
          });
          ['enabled', 'goalMl', 'bottleMl', 'intervalMin', 'startHour', 'endHour'].forEach(function (name) {
            if (saved.water && Object.prototype.hasOwnProperty.call(saved.water, name)) {
              preferences.water[name] = saved.water[name];
            }
          });
          return invoke('dalu_prefs_patch', { patch: preferences }).then(function () {
            return { status: 'ok' };
          }, function (error) {
            console.error('[notch] Could not persist Dalu preferences:', error);
            throw error;
          }).then(function () {
            return persistShelfChanges(data);
          });
        };
      }
      function persistShelfChanges(data) {
          var wanted = new Set(Array.isArray(data && data.shelf) ? data.shelf : []);
          var removed = shelfItems.filter(function (row) { return !wanted.has(row.path); });
          if (!removed.length) return Promise.resolve({ status: 'ok' });
          return removed.reduce(function (chain, row) {
            return chain.then(function () {
              return invoke('shelf_action', { action: 'remove', ids: [row.id] }).then(function () {
                shelfItems = shelfItems.filter(function (item) { return item.id !== row.id; });
              });
            });
          }, Promise.resolve()).then(listShelf).then(function () {
            return { status: 'ok' };
          });
      }
      if (key === 'file_info') {
        return function (paths) {
          return listShelf().then(function (rows) {
            return (paths || []).map(function (path) {
              var item = rows.find(function (row) { return row.path === path; });
              return {
                path: path,
                name: item ? item.name : String(path).split(/[\\/]/).pop(),
                size: item ? item.bytes : 0,
                exists: !!(item && !item.missing),
                isDir: false
              };
            });
          });
        };
      }
      if (key === 'get_thumbs') {
        return function (paths) {
          return listShelf().then(function (rows) {
            return (paths || []).reduce(function (chain, path) {
              return chain.then(function (result) {
                var item = rows.find(function (row) { return row.path === path; });
                if (!item || !item.image || item.missing) return result;
                return invoke('shelf_action', { action: 'thumb', ids: [item.id] }).then(function (thumb) {
                  if (typeof thumb === 'string') result[path] = thumb;
                  return result;
                });
              });
            }, Promise.resolve({}));
          });
        };
      }
      if (key === 'open_path' || key === 'start_file_drag') {
        return function (paths) {
          var path = Array.isArray(paths) ? paths[0] : paths;
          var item = shelfItem(path);
          if (!item) return Promise.reject(new Error('[notch] File is not in the Rust Shelf'));
          return invoke('shelf_action', {
            action: key === 'open_path' ? 'reveal' : 'drag',
            ids: [item.id]
          });
        };
      }
      // every other probe resolves to null → guarded code paths skip quietly,
      // loaders get no data → panels open blank
      var noop = function () { return Promise.resolve(null); };
      return noop;
    }
  });
  window.pywebview = { api: api, message_handlers: {} };

  // Native dwell edges drive the demo's own enter/leave handlers. While the
  // notch is click-through the webview receives no mouse input, so a DOM
  // mouseenter can only fire on a fresh move after Rust grants input; the
  // sampler's shell:hover is authoritative for the collapsed pill (and for
  // the slim hit line) and replays the demo's hover exactly: dwell on the
  // pill expands with the demo animation, leaving collapses on its delay.
  function bindNativeHover() {
    var t = T();
    if (!t || !t.event || !t.event.listen) return;
    var attempt = 0;
    var lastInside = null;
    var attach = function () {
      var result;
      try {
        result = t.event.listen('shell:hover', function (e) {
          var inside = !!(e && e.payload && e.payload.inside);
          if (inside === lastInside) return;
          lastInside = inside;
          if (inside) { if (typeof onIslandEnter === 'function') onIslandEnter(); }
          else { if (typeof onIslandLeave === 'function') onIslandLeave(); }
        });
      } catch (_) {
        result = null;
      }
      if (result && typeof result.then === 'function') {
        result.then(function (stop) {
          if (typeof stop !== 'function') scheduleRetry();
        }, scheduleRetry);
      } else if (attempt < 20) {
        scheduleRetry();
      }
    };
    var scheduleRetry = function () {
      if (attempt++ >= 20) return;
      setTimeout(attach, 100);
    };
    attach();
  }

  function signalShellReady(attempt) {
    var t = T();
    if (!t || !t.core || !t.core.invoke) {
      if (attempt < 20) {
        setTimeout(function () { signalShellReady(attempt + 1); }, 100);
      } else {
        console.error('[notch] shell_ready unavailable after retries');
      }
      return;
    }
    t.core.invoke('shell_ready').catch(function (error) {
      if (attempt < 20) {
        if (attempt === 0) console.warn('[notch] shell_ready retrying:', error);
        setTimeout(function () { signalShellReady(attempt + 1); }, 100);
      } else {
        console.error('[notch] shell_ready failed after retries:', error);
      }
    });
  }

  // Tell Tauri the shell is ready so Rust shows the (created-hidden) window,
  // and fire the pywebview event the demo engine waits for (drag regions).
  var boot = function () {
    try {
      signalShellReady(0);
      if (window.__TAURI__ && __TAURI__.core && __TAURI__.core.invoke) {
        bindNativeHover();
        bindNativeMedia();
        bindNativeShellEvents();
      }
    } catch (e) {}
    window.dispatchEvent(new Event('pywebviewready'));
  };
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 30); });
  } else {
    setTimeout(boot, 30);
  }
})();
