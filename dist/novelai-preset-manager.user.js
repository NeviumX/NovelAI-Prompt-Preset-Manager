// ==UserScript==
// @name              NovelAI Prompt Preset / Wildcards Manager
// @name:ja           NovelAI Prompt Preset / Wildcards Manager
// @name:zh           NovelAI Prompt Preset / Wildcards Manager
// @name:es           NovelAI Prompt Preset / Wildcards Manager
// @name:id           NovelAI Prompt Preset / Wildcards Manager
// @name:pt           NovelAI Prompt Preset / Wildcards Manager
// @namespace         https://github.com/NeviumX/NovelAI-Prompt-Preset-Manager
// @version           1.4.8
// @author            Nevium7, Gemini 2.5 Pro
// @description       Script to replace __TOKEN__ with any prompt you want before making a request to the NovelAI API. Also adds a UI to manage presets and wildcards on the image generation page.
// @description:ja    NovelAI の API にリクエストを行う前に、__TOKEN__ を任意のプロンプトに置き換えるスクリプト。プリセットやワイルドカードを管理するためのUIも画像生成ページに追加します。
// @description:zh    NovelAI 的 API 在請求之前，將 __TOKEN__ 替換為您想要的任何提示詞。還會在圖片生成頁面添加一個 UI 來管理預設和通配詞。
// @description:es    Script para reemplazar __TOKEN__ con cualquier prompt que desees antes de hacer una solicitud a la API de NovelAI. También agrega una UI para gestionar los presets y wildcards en la página de generación de imágenes.
// @description:id    Script untuk mengganti __TOKEN__ dengan prompt yang Anda inginkan sebelum membuat permintaan ke API NovelAI. Juga menambahkan UI untuk mengelola presets dan wildcards di halaman generasi gambar.
// @description:pt    Script para substituir __TOKEN__ com qualquer prompt que você desejar antes de fazer uma requisição à API da NovelAI. Também adiciona uma UI para gerenciar presets e wildcards na página de geração de imagens.
// @license           MIT
// @copyright         Nevium7
// @icon              https://novelai.net/icons/novelai-round.png
// @match             https://novelai.net/*
// @require           https://update.greasyfork.org/scripts/473358/1237031/JSZip.js
// @require           https://cdn.jsdelivr.net/npm/@msgpack/msgpack@3.1.2/dist.umd/msgpack.min.js
// @grant             GM_addStyle
// @grant             GM_deleteValue
// @grant             GM_getValue
// @grant             GM_listValues
// @grant             GM_setValue
// @grant             unsafeWindow
// ==/UserScript==

(function () {
  'use strict';

  const cssString = `.nai-preset-panel         {background:#0e0f21;border:1px solid rgb(34, 37, 63);padding:5px 15px;font-size:13px;color:#f0f0f0;}\r
.nai-preset-title         {font-weight:700;margin-bottom:10px;font-size:14px;padding:7px 5px 0px;}\r
.nai-textarea-wrapper     {position:relative;width:100%;background:#0e0f21;}\r
.nai-preset-textarea, .nai-textarea-overlay {width:100%;min-height:80px;max-height:300px;padding:6px;border:none;border-radius:4px;font-size:14px;box-sizing:border-box;white-space:pre-wrap;overflow-wrap:break-word;margin:0;background:transparent;}\r
.nai-preset-textarea      {position:relative;z-index:1;color:transparent;caret-color:#f8f8f8;overflow-y:auto;}\r
.nai-textarea-overlay     {position:absolute;top:0;left:0;z-index:0;height:100%;pointer-events:none;overflow:hidden;color:#f8f8f8;}\r
.nai-preset-errormsg      {display: none;color: #dd6666; font-size: 12px;margin: 5px 0 0 2px;padding: 0 5px;}\r
.newline-char             {display:inline-block;color:#dd6666;background:rgba(221,102,102,0.1);border:1px solid rgba(221,102,102,0.5);border-radius:3px;font-weight:bold;padding:0 3px;line-height:1;font-size:12px;vertical-align:middle;user-select:none;}\r
.nai-preset-controls      {display:flex;gap:6px;align-items:center;margin:6px 0}\r
.nai-preset-input         {flex:1 1 0;padding:4px 6px;border-radius:4px;border:2px solid #262946;background:#0e0f21;color:#f8f8f8}\r
.nai-btn                  {padding:4px 10px;border:1px solid rgb(34, 37, 63);background: #22253f;color: #f8f8f8;border-radius:4px;cursor:pointer;font-weight:600}\r
.nai-btn:hover            {background: #323658ff}\r
.nai-preset-list          {display:flex;flex-wrap:wrap;gap:6px;max-height:200px;overflow-y:auto;}\r
.nai-preset-item          {background:#22253f;border:1px solid rgb(34,37,63);padding:2px 6px;border-radius:4px;display:inline-flex;width:fit-content;max-width:100%;white-space:nowrap;gap:4px;align-items:center;cursor:pointer;transition:border-color .3s ease;user-select:none}\r
.nai-preset-item input    {margin:0; accent-color: #f5f3c2; cursor: pointer;}\r
.nai-preset-item:hover    {border-color: #f5f3c2;}\r
.nai-btn-remove           {display:none;border:none;background:none;color:#dd6666;font-size:15px;cursor:pointer;line-height:1}\r
.nai-btn-toggle           {width:26px;padding:4px 0;font-weight:700}\r
.nai-gear-wrap            {position:absolute; top:6px; right:6px}\r
.nai-gear-btn             {width:26px;height:26px;cursor:pointer;border:none;background:none;padding:0;display:flex;align-items:center;justify-content:center;border-radius:2px;color:#f8f8f8}\r
.nai-gear-btn.active      {color:#e7f3c2;}\r
.nai-popup                {position:absolute;bottom:100%;right:0;margin-bottom:8px;width:200px;padding:10px;background:#13152c;border:2px solid #262946;border-radius:4px;color:#eee;display:none;z-index:2147483647}\r
.nai-popup:before         {content:'';position:absolute;bottom:-6px;right:14px;border:6px solid transparent;border-top-color:#262946}\r
.nai-remain-row           {margin-top:6px;display:flex;align-items:center;gap:6px;font-size:13px;white-space:nowrap;float:left;user-select:none;}\r
.nai-remain-row input[type="checkbox"] {margin: 6px; accent-color: #f5f3c2; cursor: pointer;}\r
.nai-remain-row:hover     {cursor: pointer;}\r
.nai-has-tooltip          {position: relative;}\r
.nai-tooltip              {display:none;position:absolute;left:50%;transform:translateX(-50%);bottom:70%;z-index:100;pointer-events:none;}\r
.nai-has-tooltip:hover .nai-tooltip {display:block;}\r
.nai-tooltip-content      {width:max-content;max-width:250px;padding:6px 8px;background:#13152c;border:2px solid #262946;border-radius:4px;color:#eee;font-size:12px;white-space:pre-wrap;text-align:left;}\r
.nai-tooltip-arrow        {width:0;height:0;margin:0 auto;border:6px solid transparent;border-top-color:#262946;}\r
.nai-info-btn .nai-tooltip {left:auto;right:0;transform:none;}\r
.nai-info-btn .nai-tooltip-arrow {margin:0 6px 0 auto;}\r
.nai-text-red-bold        {color:#dd6666;font-weight:700;}\r
.nai-suggest-box          {position:fixed;z-index:2147483647;background:#191b31;border:2px solid #262946;border-radius:4px;max-height:180px;overflow-y:auto;font-size:13px;color:#eee}\r
.nai-suggest-item         {padding:4px 8px;cursor:pointer;border:1px solid rgb(34,37,63);border-radius:4px;transition:border-color .3s ease,background-color .3s ease}\r
.nai-suggest-item.active  {background-color: #323658ff;border-color: #f5f3c2;transition:background-color .3s ease,border-color .3s ease}\r
.nai-popup-header         {display:flex;justify-content:space-between;align-items:center;margin:0 0 10px;}\r
.nai-info-btn             {display:inline-flex;align-items:center;justify-content:center;color:#f8f8f8;opacity:0.6;transition:opacity .2s ease;}\r
.nai-info-btn:hover       {opacity:1;}\r
.nai-preset-search-wrapper {position: relative;flex: 1 1 0;display: flex;align-items: center;}\r
.nai-preset-search        {display:flex;gap:6px;align-items:center;margin-top:6px;}\r
.nai-preset-search-box    {width:100%;padding:4px 6px;border-radius:4px;border:2px solid #262946;background:#0e0f21;color:#f8f8f8}\r
.nai-preset-search-button {width:26px;cursor:pointer;padding:4px 0;display:flex;align-items:center;justify-content:center;border-radius:4px;color:#f8f8f8;}\r
.nai-preset-search-clear  {display: none;position: absolute;right: 4px;top: 0;bottom: 0;margin: auto;height: 20px;width: 20px;border: none;background: transparent;color: #dd6666;font-size: 16px;font-weight: bold;cursor: pointer;line-height: 1;align-items: center;justify-content: center;}\r
.nai-preset-search-clear:hover {color: #ff8888;}\r
.nai-btn-list-toggle      {width:26px;padding:4px 0;font-weight:700}\r
.nai-btn:focus-visible:not([data-mouse-clicked]), .nai-preset-search-button:focus-visible:not([data-mouse-clicked]), .nai-preset-search-clear:focus-visible:not([data-mouse-clicked]), .nai-gear-btn:focus-visible:not([data-mouse-clicked]), .nai-btn-remove:focus-visible:not([data-mouse-clicked]), .nai-preset-panel input[type="checkbox"]:focus-visible:not([data-mouse-clicked]) {outline:2px solid #f5f3c2; outline-offset:1px; border-radius:4px;}\r
.nai-preset-notification  {position: absolute;background: #191b31;border: 2px solid #262946; color: #f5f3c2;padding: 5px 10px;border-radius: 4px;font-size: 12px;z-index: 1000;animation: nai-fade-in-out 1.5s ease-out forwards;pointer-events: none;}\r
@keyframes Flash          {0%{background: #f5f3c2} 100%{background: #22253f}}\r
@keyframes Flash-Err      {0%{background: rgba(221,102,102,0.5)} 100%{background: #22253f}}\r
@keyframes nai-fade-in-out {0% { opacity: 0; transform: translateY(10px); } 10% { opacity: 1; transform: translateY(0); } 90% { opacity: 1; transform: translateY(0); }100% { opacity: 0; transform: translateY(-10px); } }`;
  const PREFIX = "naiPromptPreset:";
  const TOKEN_REMAIN_TRG = "naiRemainTokenTrigger";
  const DEBUG_MODE_TRG = "debugModeTrigger";
  function debugLog(...args) {
    if (GM_getValue(DEBUG_MODE_TRG, false)) {
      console.log(...args);
    }
  }
  class JsonManager {
    TARGET_PATH;
    _dictCache;
    _patchInstalled;
    constructor() {
      this.TARGET_PATH = "/ai/generate-image";
      this._dictCache = this.buildDict();
      this.installPatch();
    }
buildDict() {
      const dict = {};
      GM_listValues().filter((k) => k.startsWith(PREFIX)).forEach((k) => dict[k.slice(PREFIX.length)] = GM_getValue(k, ""));
      debugLog("[NovelAI Prompt Preset Manager] Preset dict built.");
      return dict;
    }
installPatch() {
      if (this._patchInstalled) return;
      this._patchInstalled = true;
      const TARGET = this.TARGET_PATH;
      const naiRemainValue = GM_getValue(TOKEN_REMAIN_TRG, false);
      const debugModeValue = GM_getValue(DEBUG_MODE_TRG, false);
      const initialDict = JSON.stringify(this._dictCache).replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
      const patchCode = `
            (function(){
            window.__naiPresetDict = JSON.parse(\`${initialDict}\`);
            window.__naiRemain = ${naiRemainValue};
            window.__naiDebugMode = ${debugModeValue};
            const debugLog = (...args) => { if (window.__naiDebugMode) console.log(...args); };
            const errorLog = (...args) => console.error(...args);

            window.addEventListener('naiRemainUpdate', e => { window.__naiRemain = e.detail; });
            window.addEventListener('naiPresetUpdate', e => { window.__naiPresetDict = e.detail; });
            window.addEventListener('naiDebugUpdate', e => {window.__naiDebugMode = e.detail; });

            const tokenRe = /__([A-Za-z0-9_.-]+?)__/g;
            const replace = s => {
                return s.replace(tokenRe, (match, tokenName) => {
                    if (Object.prototype.hasOwnProperty.call(window.__naiPresetDict, tokenName)) {
                        let presetValue = window.__naiPresetDict[tokenName];
                        if (typeof presetValue === 'string') {
                            const newlineRegex = new RegExp('\\\\r?\\\\n', 'g');
                            const newlineTestRegex = new RegExp('\\\\r?\\\\n');
                            if (newlineTestRegex.test(presetValue)){
                                return '||' + presetValue.replace(newlineRegex, '|') + '||';
                            }
                            else return presetValue;
                        }
                        return presetValue;
                    }
                    return match;
                });
            };
            const deep    = o => (typeof o==='string') ? replace(o)
                                : Array.isArray(o)      ? o.map(deep)
                                : o && typeof o==='object'
                                ? Object.fromEntries(Object.entries(o).map(([k,v])=>[k,deep(v)]))
                                : o;

            const origFetch = window.fetch;
            window.fetch = async function(input, init) {
                const url = typeof input === 'string' ? input : input.url;
                const method = init?.method || (input instanceof Request ? input.method : 'GET').toUpperCase();

                if (method === 'POST' && url.includes('${TARGET}')) {
                    const body = init?.body || (input instanceof Request ? input.body : null);
                    if (!body) return origFetch.call(this, input, init);

                    debugLog('[NovelAI Prompt Preset Manager] Intercepting POST to ${TARGET}');
                    const isFormData = body instanceof FormData;
                    let bodyText;
                    if (isFormData) {
                        const blob = body.get('request');
                        if (blob instanceof Blob) {
                            bodyText = await blob.text();
                        } else if (typeof blob === 'string') {
                            bodyText = blob;
                        } else {
                            debugLog('[PresetMgr] FormData "request" part not found. Skipping.');
                            return origFetch.call(this, input, init);
                        }
                        debugLog('[PresetMgr] Extracted JSON from FormData "request" part.');
                    } else {
                        bodyText = typeof body === 'string' ? body : await new Response(body).text();
                    }

                    if (window.__naiRemain) {
                        try {
                            const jsonData = JSON.parse(bodyText);
                            const params = jsonData.parameters || {};
                            const safeCopy = (obj) => obj ? JSON.parse(JSON.stringify(obj)) : null;
                            window.__naiLastPromptData = {
                                inputPrompt : jsonData.input ?? '',
                                caption     : safeCopy(params.v4_prompt?.caption) ?? '',
                                negCaption  : safeCopy(params.v4_negative_prompt?.caption) ?? '',
                                negative    : safeCopy(params.negative_prompt) ?? '',
                            };
                            debugLog('[PresetMgr] Stored raw prompt data for patching.');
                        } catch(e) { console.error('[PresetMgr] Error parsing prompt data:', e); }
                    }

                    const modifiedBody = JSON.stringify(deep(JSON.parse(bodyText)));

                    if( modifiedBody === bodyText ) {
                        debugLog('[PresetMgr] No changes in body, skipping patching.'); 
                        return origFetch.call(this, input, init);
                    }

                    let finalBody;
                    if (isFormData) {
                        const newForm = new FormData();
                        for (const [key, value] of body.entries()) {
                            if (key === 'request') {
                                newForm.set(key, new Blob([modifiedBody], { type: 'application/json' }), 'blob');
                            } else {
                                newForm.set(key, value);
                            }
                        }
                        finalBody = newForm;
                        debugLog('[PresetMgr] Rebuilt FormData with modified JSON.');
                    } else {
                        finalBody = modifiedBody;
                    }

                    let finalInput, finalInit;
                    if (typeof input === 'string') {
                        finalInput = input;
                        finalInit = {...init, body: finalBody};
                    } else {
                        finalInput = new Request(input, { body: finalBody });
                        finalInit = undefined;
                    }

                    const res = await origFetch.call(this, finalInput, finalInit);
                    if (!window.__naiRemain || !res.ok) return res;
                    const contentType = res.headers.get('Content-Type') || '';
                    try {
                        // generate-image: ZIP
                        if (contentType.includes('binary/octet-stream')) return await patchZipResponse(res);
                        // generate-image-stream: 4 バイトの長さが前に付いた MsgPack フレームの列
                        if (contentType.includes('application/msgpack')) return patchStreamResponse(res);
                    } catch (e) {
                        errorLog('[PresetMgr] Failed to patch response, returning original:', e);
                    }
                    return res;
                } else {
                    return origFetch.call(this, input, init);
                }
            };

            /*── ZIP レスポンス: image_N.(png|webp) を書き換えて再圧縮する ──*/
            async function patchZipResponse(res) {
                if (typeof window.JSZip === 'undefined') {
                    errorLog('[PresetMgr] window.JSZip is undefined. Cannot process ZIP.');
                    return res;
                }
                // 失敗したときに元の res をそのまま返せるよう、clone から読む
                const zip = await window.JSZip.loadAsync(await res.clone().arrayBuffer());
                const imageFile = zip.file(/image_\\d+\\.(png|webp)$/)[0];
                if (!imageFile) {
                    errorLog('[PresetMgr] No PNG/WebP file found in the ZIP.');
                    return res;
                }
                debugLog('[PresetMgr] Found image in ZIP:', imageFile.name);
                const patched = patchImage(await imageFile.async('arraybuffer'));
                if (!patched) return res;

                zip.file(imageFile.name, patched);
                const newZip = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE', compressionOptions: { level: 1 } });
                debugLog('[PresetMgr] Repacked ZIP with patched image.');
                return new Response(newZip, { status: res.status, statusText: res.statusText, headers: new Headers(res.headers) });
            }

            /*── ストリームレスポンス: フレームを順に流し、final フレームの画像だけ書き換える ──*/
            function patchStreamResponse(res) {
                if (typeof window.MessagePack === 'undefined' || !res.body) {
                    errorLog('[PresetMgr] MessagePack is undefined or response body is null. Cannot patch stream.');
                    return res;
                }
                debugLog('[PresetMgr] Stream response detected. Patching final frame...');
                const reader = res.body.getReader();
                const stream = new ReadableStream({
                    async start(controller) {
                        let buffer = new Uint8Array(0);
                        try {
                            while (true) {
                                const { value, done } = await reader.read();
                                if (done) break;
                                buffer = concatBytes(buffer, value);

                                while (buffer.length >= 4) {
                                    const frameLen = readUint32(buffer, 0);
                                    if (buffer.length < 4 + frameLen) break;
                                    controller.enqueue(patchFrame(buffer.subarray(0, 4 + frameLen)));
                                    buffer = buffer.subarray(4 + frameLen);
                                }
                            }
                            if (buffer.length) controller.enqueue(buffer);
                            controller.close();
                        } catch (e) {
                            errorLog('[PresetMgr] Error during stream parsing:', e);
                            controller.error(e);
                        }
                    }
                });
                return new Response(stream, { status: res.status, statusText: res.statusText, headers: new Headers(res.headers) });
            }

            // final 以外のフレームや、書き換えに失敗したフレームは元のバイト列をそのまま返す
            function patchFrame(frame) {
                try {
                    const item = window.MessagePack.decode(frame.subarray(4));
                    if (!item || item.event_type !== 'final' || !(item.image instanceof Uint8Array)) return frame;

                    const patched = patchImage(item.image.slice().buffer);
                    if (!patched) return frame;

                    item.image = new Uint8Array(patched);
                    const payload = window.MessagePack.encode(item);
                    const out = new Uint8Array(4 + payload.length);
                    writeUint32(out, 0, payload.length);
                    out.set(payload, 4);
                    return out;
                } catch (e) {
                    errorLog('[PresetMgr] Failed to patch a stream frame, passing through:', e);
                    return frame;
                }
            }

            /*── 画像形式の判定と振り分け ──*/
            function detectImageType(u8) {
                if (u8.length > 8 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47) return 'png';
                if (u8.length > 12 && u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46
                    && u8[8] === 0x57 && u8[9] === 0x45 && u8[10] === 0x42 && u8[11] === 0x50) return 'webp';
                return null;
            }
            function patchImage(arrayBuf) {
                const raw = window.__naiLastPromptData;
                if (!raw) return null;
                const type = detectImageType(new Uint8Array(arrayBuf));
                debugLog('[PresetMgr] Patching image metadata. type:', type);
                const patched = type === 'png' ? patchPng(arrayBuf, raw)
                              : type === 'webp' ? patchWebp(arrayBuf, raw)
                              : null;
                if (patched) {
                    window.__naiLastPromptData = null;
                    debugLog('[NovelAI Prompt Preset Manager] Image metadata patching finished.');
                } else {
                    debugLog('[PresetMgr] No patch applied.');
                }
                return patched;
            }

            /*── Comment JSON (生成パラメータ) を置換前のプロンプトで書き換える ──*/
            function patchCommentMeta(meta, raw) {
                if (raw.inputPrompt && meta.prompt) { meta.prompt = raw.inputPrompt; }
                if (raw.caption && meta.v4_prompt?.caption) {
                    meta.v4_prompt.caption.base_caption = raw.caption.base_caption ?? meta.v4_prompt.caption.base_caption;
                    meta.v4_prompt.caption.char_captions = raw.caption.char_captions ?? meta.v4_prompt.caption.char_captions;
                }
                if (raw.negCaption && meta.v4_negative_prompt?.caption) {
                    meta.v4_negative_prompt.caption.base_caption = raw.negCaption.base_caption ?? meta.v4_negative_prompt.caption.base_caption;
                    meta.v4_negative_prompt.caption.char_captions = raw.negCaption.char_captions ?? meta.v4_negative_prompt.caption.char_captions;
                }
                if (raw.negative && meta.uc) { meta.uc = raw.negative; }
                return meta;
            }

            /*── WebP 書き換え ──
             * 最終画像は WebP で返り、メタデータは EXIF チャンクの中にある。
             *   IFD0 0x010E ImageDescription : プロンプト
             *   ExifIFD 0x9286 UserComment    : "ASCII\\0\\0\\0" + JSON {Title, Description, Software, Source, Generation time, Comment}
             * サイトの保存形式を PNG にした場合は、ブラウザ側がこの UserComment の JSON から PNG の tEXt を作る。
             * そのため、ここを書き換えれば WebP / PNG どちらの保存形式でも反映される。
             */
            function patchWebp(arrayBuf, raw) {
                const data = new Uint8Array(arrayBuf);
                const readLE32 = (u8, i) => (u8[i] | (u8[i+1] << 8) | (u8[i+2] << 16) | (u8[i+3] << 24)) >>> 0;
                const writeLE32 = (u8, i, v) => { u8[i] = v & 0xFF; u8[i+1] = (v >>> 8) & 0xFF; u8[i+2] = (v >>> 16) & 0xFF; u8[i+3] = (v >>> 24) & 0xFF; };

                // RIFF チャンクを走査して EXIF を探す
                const chunks = [];
                let p = 12;
                let exifIndex = -1;
                while (p + 8 <= data.length) {
                    const fourcc = String.fromCharCode(data[p], data[p+1], data[p+2], data[p+3]);
                    const len = readLE32(data, p + 4);
                    if (fourcc === 'EXIF') exifIndex = chunks.length;
                    chunks.push({ fourcc: fourcc, payload: data.subarray(p + 8, p + 8 + len) });
                    p += 8 + len + (len & 1);
                }
                if (exifIndex < 0) {
                    debugLog('[PresetMgr] EXIF chunk not found in WebP.');
                    return null;
                }

                const newExif = patchExif(chunks[exifIndex].payload, raw);
                if (!newExif) return null;
                chunks[exifIndex].payload = newExif;

                // RIFF を組み直す
                const total = chunks.reduce((sum, c) => sum + 8 + c.payload.length + (c.payload.length & 1), 12);
                const out = new Uint8Array(total);
                out.set(data.subarray(0, 12), 0);
                writeLE32(out, 4, total - 8);
                let o = 12;
                for (const c of chunks) {
                    for (let k = 0; k < 4; k++) out[o + k] = c.fourcc.charCodeAt(k);
                    writeLE32(out, o + 4, c.payload.length);
                    out.set(c.payload, o + 8);
                    o += 8 + c.payload.length + (c.payload.length & 1);
                }
                return out.buffer;
            }

            /*── EXIF (TIFF) の ImageDescription と UserComment を書き換えて組み直す ──*/
            function patchExif(exif, raw) {
                const le = exif[0] === 0x49 && exif[1] === 0x49;
                if (!le && !(exif[0] === 0x4D && exif[1] === 0x4D)) {
                    debugLog('[PresetMgr] Invalid TIFF header in EXIF.');
                    return null;
                }
                const r16 = i => le ? (exif[i] | (exif[i+1] << 8)) : ((exif[i] << 8) | exif[i+1]);
                const r32 = i => (le
                    ? (exif[i] | (exif[i+1] << 8) | (exif[i+2] << 16) | (exif[i+3] << 24))
                    : ((exif[i] << 24) | (exif[i+1] << 16) | (exif[i+2] << 8) | exif[i+3])) >>> 0;
                const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
                const EXIF_IFD_TAG = 0x8769;

                const readIfd = off => {
                    const n = r16(off);
                    const entries = [];
                    for (let i = 0; i < n; i++) {
                        const e = off + 2 + i * 12;
                        const tag = r16(e), type = r16(e + 2), count = r32(e + 4);
                        const size = (TYPE_SIZE[type] || 1) * count;
                        const valOff = size <= 4 ? e + 8 : r32(e + 8);
                        entries.push({ tag: tag, type: type, count: count, bytes: exif.slice(valOff, valOff + size), pointer: r32(e + 8) });
                    }
                    return { entries: entries, next: r32(off + 2 + n * 12) };
                };

                const ifd0 = readIfd(r32(4));
                const exifPtr = ifd0.entries.find(e => e.tag === EXIF_IFD_TAG);
                const exifIfd = exifPtr ? readIfd(exifPtr.pointer) : null;
                // 想定外の構造 (サムネイル IFD や GPS などの別ポインタ) はオフセットを壊すおそれがあるので触らない
                const hasOtherPointer = list => list.some(e => e.tag === 0x8825 || e.tag === 0xA005);
                if (ifd0.next !== 0 || (exifIfd && exifIfd.next !== 0) || hasOtherPointer(ifd0.entries) || (exifIfd && hasOtherPointer(exifIfd.entries))) {
                    debugLog('[PresetMgr] Unsupported EXIF layout, skipping patch.');
                    return null;
                }

                const utf8 = s => new TextEncoder().encode(s);
                // サーバーは非 ASCII 文字を \\uXXXX でエスケープした JSON を書いているので、それに合わせる
                const BACKSLASH = String.fromCharCode(92);
                const asciiJson = obj => {
                    const s = JSON.stringify(obj);
                    let outStr = '';
                    for (let i = 0; i < s.length; i++) {
                        const c = s.charCodeAt(i);
                        outStr += c < 0x80 ? s[i] : BACKSLASH + 'u' + c.toString(16).padStart(4, '0');
                    }
                    return outStr;
                };

                let modified = false;

                // IFD0 ImageDescription
                const desc = ifd0.entries.find(e => e.tag === 0x010E);
                if (desc && raw.inputPrompt) {
                    desc.bytes = concatBytes(utf8(raw.inputPrompt), new Uint8Array([0]));
                    desc.type = 2;
                    desc.count = desc.bytes.length;
                    modified = true;
                    debugLog('[PresetMgr] EXIF ImageDescription patched.');
                }

                // ExifIFD UserComment
                const uc = exifIfd && exifIfd.entries.find(e => e.tag === 0x9286);
                if (uc && uc.bytes.length > 8) {
                    const prefix = uc.bytes.subarray(0, 8);
                    let body = uc.bytes.subarray(8);
                    let trailingNul = 0;
                    while (body.length && body[body.length - 1] === 0) { body = body.subarray(0, body.length - 1); trailingNul++; }
                    try {
                        const ucObj = JSON.parse(new TextDecoder().decode(body));
                        if (raw.inputPrompt && typeof ucObj.Description === 'string') ucObj.Description = raw.inputPrompt;
                        if (typeof ucObj.Comment === 'string') {
                            ucObj.Comment = JSON.stringify(patchCommentMeta(JSON.parse(ucObj.Comment), raw));
                        }
                        const newBytes = concatBytes(concatBytes(prefix, utf8(asciiJson(ucObj))), new Uint8Array(trailingNul));
                        uc.bytes = newBytes;
                        uc.count = newBytes.length;
                        modified = true;
                        debugLog('[PresetMgr] EXIF UserComment patched.');
                    } catch (e) {
                        errorLog('[PresetMgr] Failed to parse EXIF UserComment JSON:', e);
                    }
                }

                if (!modified) {
                    debugLog('[PresetMgr] Target EXIF tags (ImageDescription / UserComment) not found.');
                    return null;
                }

                // TIFF を組み直す: ヘッダー → IFD0 + 値 → ExifIFD + 値
                const ifdSize = ifd => 2 + ifd.entries.length * 12 + 4;
                const dataSize = ifd => ifd.entries.reduce((sum, e) => sum + (e.bytes.length > 4 ? e.bytes.length + (e.bytes.length & 1) : 0), 0);
                const ifd0Off = 8;
                const exifIfdOff = ifd0Off + ifdSize(ifd0) + dataSize(ifd0);
                const total = exifIfdOff + (exifIfd ? ifdSize(exifIfd) + dataSize(exifIfd) : 0);
                const out = new Uint8Array(total);
                const w16 = (i, v) => { if (le) { out[i] = v & 0xFF; out[i+1] = (v >>> 8) & 0xFF; } else { out[i] = (v >>> 8) & 0xFF; out[i+1] = v & 0xFF; } };
                const w32 = (i, v) => {
                    if (le) { out[i] = v & 0xFF; out[i+1] = (v >>> 8) & 0xFF; out[i+2] = (v >>> 16) & 0xFF; out[i+3] = (v >>> 24) & 0xFF; }
                    else { out[i] = (v >>> 24) & 0xFF; out[i+1] = (v >>> 16) & 0xFF; out[i+2] = (v >>> 8) & 0xFF; out[i+3] = v & 0xFF; }
                };

                out.set(exif.subarray(0, 4), 0);
                w32(4, ifd0Off);
                const writeIfd = (ifd, off) => {
                    w16(off, ifd.entries.length);
                    let dataOff = off + ifdSize(ifd);
                    ifd.entries.forEach((e, i) => {
                        const ent = off + 2 + i * 12;
                        w16(ent, e.tag);
                        w16(ent + 2, e.type);
                        w32(ent + 4, e.count);
                        if (e.tag === EXIF_IFD_TAG) {
                            w32(ent + 8, exifIfdOff);
                        } else if (e.bytes.length <= 4) {
                            out.set(e.bytes, ent + 8);
                        } else {
                            w32(ent + 8, dataOff);
                            out.set(e.bytes, dataOff);
                            dataOff += e.bytes.length + (e.bytes.length & 1);
                        }
                    });
                    w32(off + 2 + ifd.entries.length * 12, 0);
                };
                writeIfd(ifd0, ifd0Off);
                if (exifIfd) writeIfd(exifIfd, exifIfdOff);
                return out;
            }

            /*── PNG 書き換え ──
             * tEXt / iTXt の Description と、tEXt の Comment (生成パラメータの JSON) を書き換える
             */
            function patchPng(arrayBuf, raw) {
                let data = new Uint8Array(arrayBuf);
                let modified = false;
                let p = 8;
                while (p + 12 <= data.length) {
                    const len = readUint32(data, p);
                    const type = String.fromCharCode(data[p+4], data[p+5], data[p+6], data[p+7]);
                    if (type === 'IEND') break;

                    if (type === 'tEXt' || type === 'iTXt') {
                        const body = data.subarray(p + 8, p + 8 + len);
                        const nul = body.indexOf(0);
                        const key = nul < 0 ? '' : String.fromCharCode(...body.subarray(0, nul));
                        let headerLen = nul + 1;
                        if (type === 'iTXt') {
                            // keyword の後ろ: compressionFlag(1) + compressionMethod(1) + languageTag\\0 + translatedKeyword\\0
                            headerLen = body.indexOf(0, headerLen + 2) + 1;
                            headerLen = body.indexOf(0, headerLen) + 1;
                        }

                        let newText = null;
                        if (key === 'Description' && raw.inputPrompt) {
                            newText = raw.inputPrompt;
                        } else if (key === 'Comment' && type === 'tEXt') {
                            const meta = JSON.parse(new TextDecoder().decode(body.subarray(headerLen)));
                            newText = JSON.stringify(patchCommentMeta(meta, raw));
                        }

                        if (newText !== null && headerLen > 0) {
                            const header = body.slice(0, headerLen);
                            // 非圧縮で書き込むので iTXt の compressionFlag は 0 にする
                            if (type === 'iTXt') header[nul + 1] = 0;
                            data = replacePngChunk(data, p, concatBytes(header, new TextEncoder().encode(newText)));
                            modified = true;
                            debugLog('[PresetMgr] PNG ' + type + ' "' + key + '" patched.');
                        }
                    }
                    p += 12 + readUint32(data, p);
                }
                return modified ? data.buffer : null;
            }

            // p から始まるチャンクの中身を newBody に差し替え、長さと CRC を書き直す
            function replacePngChunk(data, p, newBody) {
                const oldLen = readUint32(data, p);
                const out = new Uint8Array(data.length - oldLen + newBody.length);
                out.set(data.subarray(0, p + 8), 0);
                out.set(newBody, p + 8);
                out.set(data.subarray(p + 12 + oldLen), p + 12 + newBody.length);
                writeUint32(out, p, newBody.length);
                writeUint32(out, p + 8 + newBody.length, crc32(out, p + 4, 4 + newBody.length));
                return out;
            }

            /*── バイナリヘルパー関数 ──*/
            function concatBytes(a, b) { const r = new Uint8Array(a.length + b.length); r.set(a, 0); r.set(b, a.length); return r; }
            function readUint32(u8, idx) { return ((u8[idx] << 24) | (u8[idx+1] << 16) | (u8[idx+2] << 8) | u8[idx+3]) >>> 0; }
            function writeUint32(u8, idx, v) { u8[idx] = v >>> 24; u8[idx+1] = v >>> 16; u8[idx+2] = v >>> 8; u8[idx+3] = v & 0xFF; }
            function crc32(u8, off, len) {
                let c = ~0 >>> 0;
                for (let i = 0; i < len; i++) {
                    c ^= u8[off + i];
                    for (let k = 0; k < 8; k++) c = (c & 1) ? (c >>> 1) ^ 0xEDB88320 : (c >>> 1);
                }
                return (~c) >>> 0;
            }
            })();`;
      const scr = document.createElement("script");
      scr.textContent = patchCode;
      document.documentElement.appendChild(scr);
      scr.remove();
      debugLog("[NovelAI Prompt Preset Manager] Patches installed to handle JSON/PNG/WebP.");
    }
    updateDict() {
      this._dictCache = this.buildDict();
      unsafeWindow.dispatchEvent(
        new CustomEvent("naiPresetUpdate", { detail: this._dictCache })
      );
    }
    getDict() {
      return this._dictCache;
    }
  }
  const jsonManagerSingleton = new JsonManager();
  class SuggestionManager {
    jsonMgr;
    editor;
    box;
    selIdx = -1;
    _updateHandler;
    _navHandler;
    _hideHandler;
    _mousedownHandler;
    _mouseoverHandler;
    _escapeKeyHandler;
    constructor(editor, jsonMgr) {
      this.jsonMgr = jsonMgr;
      this.editor = editor;
      this.box = this.createBox();
      this.bind();
    }
    createBox() {
      const div = document.createElement("div");
      div.className = "nai-suggest-box";
      div.style.display = "none";
      document.body.appendChild(div);
      return div;
    }
    bind() {
      this._updateHandler = () => this.update();
      this._navHandler = (e) => this.nav(e);
      this._hideHandler = () => this.hide();
      this._mousedownHandler = (e) => {
        const target = e.target;
        if (target.classList.contains("nai-suggest-item")) {
          e.preventDefault();
          this.choose(target, e.shiftKey);
        }
      };
      this._mouseoverHandler = (e) => {
        const target = e.target;
        if (target.classList.contains("nai-suggest-item")) {
          e.preventDefault();
          this.selIdx = [...this.box.children].indexOf(target);
          this.highlight();
        }
      };
      this._escapeKeyHandler = (e) => {
        if (e.key === "Escape") this.hide();
      };
      this.editor.addEventListener("input", this._updateHandler);
      this.editor.addEventListener("keydown", this._navHandler);
      this.editor.addEventListener("click", this._hideHandler);
      this.box.addEventListener("mousedown", this._mousedownHandler);
      this.box.addEventListener("mouseover", this._mouseoverHandler);
      document.addEventListener("keydown", this._escapeKeyHandler);
    }
    textBeforeCaret() {
      const sel = window.getSelection();
      if (!sel || !sel.anchorNode || !this.editor.contains(sel.anchorNode)) return "";
      const rng = sel.getRangeAt(0).cloneRange();
      rng.collapse(true);
      rng.setStart(this.editor, 0);
      return rng.toString();
    }
    update() {
      const txt = this.textBeforeCaret();
      const dict = this.jsonMgr.getDict();
      const mVal = txt.match(/__([A-Za-z0-9_.-]+)__(\w*)$/);
      if (mVal && dict[mVal[1]]) {
        const [, key, part] = mVal;
        const list = dict[key].split(/\r?\n/).filter(Boolean).filter((l) => l.toLowerCase().includes(part.toLowerCase())).slice(0, 100);
        if (list.length) return this.render(list.map((t) => ({ type: "value", text: t, originalKey: key })));
      }
      const mTok = txt.match(/__([A-Za-z0-9_.-]*)$/);
      if (mTok) {
        const prefix = mTok[1].toLowerCase();
        let keys = Object.keys(dict);
        keys = prefix ? keys.filter((k) => k.toLowerCase().startsWith(prefix)) : keys;
        keys.sort();
        keys = keys.slice(0, 100);
        if (keys.length) return this.render(keys.map((k) => ({ type: "token", text: `__${k}__` })));
      }
      this.hide();
    }
    render(items) {
      this.box.innerHTML = "";
      items.forEach((itemData) => {
        const div = document.createElement("div");
        div.className = "nai-suggest-item";
        div.textContent = itemData.text;
        div.dataset.type = itemData.type;
        if (itemData.type === "value" && itemData.originalKey) {
          div.dataset.originalKey = itemData.originalKey;
        }
        this.box.appendChild(div);
      });
      this.selIdx = 0;
      this.highlight();
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const rect = sel.getRangeAt(0).getBoundingClientRect();
        this.box.style.left = `${rect.left + window.scrollX}px`;
        this.box.style.top = `${rect.bottom + window.scrollY + 4}px`;
        this.box.style.display = "block";
      } else {
        this.hide();
      }
    }
    nav(e) {
      if (this.box.style.display === "none") return;
      const items = [...this.box.children];
      if (!items.length) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        this.selIdx = (this.selIdx + 1) % items.length;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        this.selIdx = (this.selIdx - 1 + items.length) % items.length;
      }
      if (e.key === "Tab" || e.key === " ") {
        e.preventDefault();
        this.choose(items[this.selIdx], e.shiftKey);
      }
      this.highlight();
    }
    choose(itemElement, shiftPressed = false) {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return this.hide();
      const fullTextBeforeCaret = this.textBeforeCaret();
      const itemType = itemElement.dataset.type;
      const suggestionText = itemElement.textContent;
      let textToInsert = "";
      let charactersToDelete = 0;
      const newlineReplaceRegex = /\r?\n/g;
      const newlineTestRegex = /\r?\n/;
      if (itemType === "value") {
        const valueTriggerRegex = /__([A-Za-z0-9_.-]+)__(\w*)$/;
        const currentTriggerMatch = fullTextBeforeCaret.match(valueTriggerRegex);
        if (currentTriggerMatch) {
          charactersToDelete = currentTriggerMatch[0].length;
        } else {
          charactersToDelete = 0;
        }
        if (shiftPressed) {
          const presetName = itemElement.dataset.originalKey;
          const presetContent = this.jsonMgr.getDict()[presetName];
          if (typeof presetContent === "string") {
            if (newlineTestRegex.test(presetContent)) {
              textToInsert = "||" + presetContent.replace(newlineReplaceRegex, "|") + "||";
            } else {
              textToInsert = presetContent + ", ";
            }
          } else {
            textToInsert = suggestionText + ", ";
          }
        } else {
          textToInsert = suggestionText + ", ";
        }
      } else if (itemType === "token") {
        const tokenTriggerRegex = /__([A-Za-z0-9_.-]*)$/;
        const fullTokenTriggerRegex = /__([A-Za-z0-9_.-]+)__$/;
        let currentTriggerMatch = fullTextBeforeCaret.match(fullTokenTriggerRegex);
        if (currentTriggerMatch) {
          charactersToDelete = currentTriggerMatch[0].length;
        } else {
          currentTriggerMatch = fullTextBeforeCaret.match(tokenTriggerRegex);
          if (currentTriggerMatch) {
            charactersToDelete = currentTriggerMatch[0].length;
          } else {
            charactersToDelete = 0;
          }
        }
        if (shiftPressed) {
          const presetName = suggestionText.slice(2, -2);
          const presetContent = this.jsonMgr.getDict()[presetName];
          if (typeof presetContent === "string") {
            if (newlineTestRegex.test(presetContent)) {
              textToInsert = "||" + presetContent.replace(newlineReplaceRegex, "|") + "||";
            } else {
              textToInsert = presetContent + ", ";
            }
          } else {
            textToInsert = suggestionText + ", ";
          }
        } else {
          textToInsert = suggestionText + ", ";
        }
      }
      if (charactersToDelete > 0 || textToInsert) {
        for (let i = 0; i < charactersToDelete; i++) sel.modify("extend", "backward", "character");
        document.execCommand("insertText", false, textToInsert);
      }
      this.hide();
    }
    highlight() {
      const items = [...this.box.children];
      items.forEach((d, i) => {
        d.classList.toggle("active", i === this.selIdx);
      });
      if (items.length > 0 && this.selIdx >= 0 && this.selIdx < items.length) {
        const selectedItem = items[this.selIdx];
        const box = this.box;
        const itemTop = selectedItem.offsetTop;
        const itemBottom = itemTop + selectedItem.offsetHeight;
        const boxScrollTop = box.scrollTop;
        const boxVisibleHeight = box.clientHeight;
        if (itemTop < boxScrollTop) {
          box.scrollTop = itemTop;
        } else if (itemBottom > boxScrollTop + boxVisibleHeight) {
          box.scrollTop = itemBottom - boxVisibleHeight;
        }
      }
    }
    hide() {
      this.box.style.display = "none";
      this.selIdx = -1;
    }
    destroy() {
      this.editor.removeEventListener("input", this._updateHandler);
      this.editor.removeEventListener("keydown", this._navHandler);
      this.editor.removeEventListener("click", this._hideHandler);
      this.box.removeEventListener("mousedown", this._mousedownHandler);
      this.box.removeEventListener("mouseover", this._mouseoverHandler);
      document.removeEventListener("keydown", this._escapeKeyHandler);
      this.box.remove();
    }
  }
  class ProseMirrorObserver {
    jsonMgr;
    map;
    mo;
    constructor(jsonMgr) {
      this.jsonMgr = jsonMgr;
      this.map = new Map();
      this.mo = new MutationObserver((m) => this.handle(m));
      this.start();
    }
    start() {
      this.mo.observe(document.documentElement, { childList: true, subtree: true });
    }
    attach(node) {
      if (!node.isContentEditable) return;
      if (this.map.has(node)) return;
      const sm = new SuggestionManager(node, this.jsonMgr);
      this.map.set(node, sm);
    }
    detach(node) {
      const sm = this.map.get(node);
      if (!sm) return;
      sm.destroy();
      this.map.delete(node);
    }
    handle(muts) {
      muts.forEach((m) => {
        m.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          const elementsSet = new Set(n.querySelectorAll?.("div.ProseMirror[contenteditable]"));
          if (elementsSet && elementsSet.size !== 0) {
            elementsSet.forEach((el) => {
              this.attach(el);
            });
            elementsSet.clear();
          } else return;
        });
        m.removedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          if (n.classList?.contains("ProseMirror")) this.detach(n);
        });
      });
    }
  }
  const messageTranslations = {
    "en": {
      doubleUnderscoreError: "[NovelAI Prompt Preset Manager]\nERROR: Do not use double-underscore (__) to the preset name.\n\nThis symbol should only be used to enclose actual preset tokens.",
      importFailure: "[NovelAI Prompt Preset Manager]\nFailed to import: ",
      importSuccess: "[NovelAI Prompt Preset Manager]\nImported ${importCount} new preset(s).\nAlready existing presets are not overwritten.",
      confirmDeletePreset: "[NovelAI Prompt Preset Manager]\nDelete preset?: ",
      confirmDeleteAllPresets: "[NovelAI Prompt Preset Manager]\nDelete ALL saved presets?",
      allPresetsDeleted: "[NovelAI Prompt Preset Manager]\nAll presets deleted."
    },
    "ja": {
      doubleUnderscoreError: "[NovelAI Prompt Preset Manager]\nエラー: プリセット名にダブルアンダースコア (__) を使用しないでください。\n\nこの記号は、実際のプリセットトークンを囲むときだけに使用する必要があります。",
      importFailure: "[NovelAI Prompt Preset Manager]\nインポートに失敗しました: ",
      importSuccess: "[NovelAI Prompt Preset Manager]\n${importCount}個の新しいプリセットをインポートしました。\n既に存在していたものは上書きされていません。",
      confirmDeletePreset: "[NovelAI Prompt Preset Manager]\nプリセットを削除しますか？: ",
      confirmDeleteAllPresets: "[NovelAI Prompt Preset Manager]\n保存されているすべてのプリセットを削除しますか？",
      allPresetsDeleted: "[NovelAI Prompt Preset Manager]\nすべてのプリセットが削除されました。"
    },
    "zh": {
      doubleUnderscoreError: "[NovelAI Prompt Preset Manager]\n错误：预设名称中不能使用双下划线 (__)。\n此符号仅用于包围实际的预设令牌。",
      importFailure: "[NovelAI Prompt Preset Manager]\n导入失败： ",
      importSuccess: "[NovelAI Prompt Preset Manager]\n成功导入 ${importCount} 个新预设。\n已存在的预设不会被覆盖。",
      confirmDeletePreset: "[NovelAI Prompt Preset Manager]\n删除预设？: ",
      confirmDeleteAllPresets: "[NovelAI Prompt Preset Manager]\n删除所有保存的预设？",
      allPresetsDeleted: "[NovelAI Prompt Preset Manager]\n所有预设已删除。"
    },
    "es": {
      doubleUnderscoreError: "[NovelAI Prompt Preset Manager]\nError: No se puede usar doble subrayado (__) en el nombre del presest.\nEste símbolo solo se debe usar para envolver el token real del presest.",
      importFailure: "[NovelAI Prompt Preset Manager]\nError al importar: ",
      importSuccess: "[NovelAI Prompt Preset Manager]\nSe importaron ${importCount} nuevos presest.\nLos presest existentes no se sobrescriben.",
      confirmDeletePreset: "[NovelAI Prompt Preset Manager]\nEliminar presest? ",
      confirmDeleteAllPresets: "[NovelAI Prompt Preset Manager]\nEliminar todos los presest guardados?",
      allPresetsDeleted: "[NovelAI Prompt Preset Manager]\nTodos los presest se han eliminado."
    },
    "id": {
      doubleUnderscoreError: "[NovelAI Prompt Preset Manager]\nError: Tidak boleh menggunakan double underscore (__) dalam nama presest.\nSimbol ini hanya boleh digunakan untuk mengelilingi token sebenar presest.",
      importFailure: "[NovelAI Prompt Preset Manager]\nGagal mengimpor: ",
      importSuccess: "[NovelAI Prompt Preset Manager]\n${importCount} presest baru berhasil diimpor.\nPresest yang ada tidak akan disetel ulang.",
      confirmDeletePreset: "[NovelAI Prompt Preset Manager]\nHapus presest? ",
      confirmDeleteAllPresets: "[NovelAI Prompt Preset Manager]\nHapus semua presest yang disimpan?",
      allPresetsDeleted: "[NovelAI Prompt Preset Manager]\nSemua presest telah dihapus."
    },
    "pt": {
      doubleUnderscoreError: "[NovelAI Prompt Preset Manager]\nErro: Não é possível usar sublinhado duplo (__) no nome do presest.\nEste símbolo deve ser usado apenas para envolver o token real do presest.",
      importFailure: "[NovelAI Prompt Preset Manager]\nErro ao importar: ",
      importSuccess: "[NovelAI Prompt Preset Manager]\n${importCount} presest novos foram importados.\nOs presest existentes não serão sobrescritos.",
      confirmDeletePreset: "[NovelAI Prompt Preset Manager]\nExcluir presest? ",
      confirmDeleteAllPresets: "[NovelAI Prompt Preset Manager]\nExcluir todos os presest salvos?",
      allPresetsDeleted: "[NovelAI Prompt Preset Manager]\nTodos os presest foram excluídos."
    }
  };
  const uiMessageTranslations = {
    "en": {
      presetNameError: "The preset name contains invalid characters.",
      presetLengthError: "The preset name is too long.",
      tooltipEnableDebugLog: "Outputs debug logs to the console. Can be checked from devtools.",
      tooltipRemainToken: "Sets whether to leave the preset token in the metadata.",
      tooltipAboutThisScript: "About this script",
      popupPresetAdded: "Preset added.⇒ ",
      popupPresetUpdated: "Preset updated.⇒ "
    },
    "ja": {
      presetNameError: "プリセット名に使用できない文字が含まれています。",
      presetLengthError: "プリセット名が長すぎます。",
      tooltipEnableDebugLog: "コンソールにデバッグログを出力します。devtoolsから確認できます。",
      tooltipRemainToken: "メタデータにプリセットトークンを残すかどうかを設定します。",
      tooltipAboutThisScript: "このスクリプトについて",
      popupPresetAdded: "プリセットが追加されました。⇒ ",
      popupPresetUpdated: "プリセットが更新されました。⇒ "
    },
    "zh": {
      presetNameError: "预设名称包含无效字符。",
      presetLengthError: "预设名称过长。",
      tooltipEnableDebugLog: "将调试日志输出到控制台。可以在 devtools 中查看。",
      tooltipRemainToken: "设置是否在元数据中保留预设令牌。",
      tooltipAboutThisScript: "关于此脚本",
      popupPresetAdded: "预设已添加。⇒ ",
      popupPresetUpdated: "预设已更新。⇒ "
    },
    "es": {
      presetNameError: "El nombre del presest contiene caracteres inválidos.",
      presetLengthError: "El nombre del presest es demasiado largo.",
      tooltipEnableDebugLog: "Se imprimen los registros de depuración en la consola. Se pueden verificar desde devtools.",
      tooltipRemainToken: "Se establece si se deja el token del presest en el metadato.",
      tooltipAboutThisScript: "Acerca de este script",
      popupPresetAdded: "Presest agregado.⇒ ",
      popupPresetUpdated: "Presest actualizado.⇒ "
    },
    "id": {
      presetNameError: "Nama presest berisi karakter yang tidak valid.",
      presetLengthError: "Nama presest terlalu panjang.",
      tooltipEnableDebugLog: "Mencetak log debug ke konsol. Bisa dicek dari devtools.",
      tooltipRemainToken: "Menetapkan apakah token presest di simpan di metadata.",
      tooltipAboutThisScript: "Tentang skrip ini",
      popupPresetAdded: "Presest ditambahkan.⇒ ",
      popupPresetUpdated: "Presest diperbarui.⇒ "
    },
    "pt": {
      presetNameError: "O nome do presest contém caracteres inválidos.",
      presetLengthError: "O nome do presest é muito longo.",
      tooltipEnableDebugLog: "Imprime os registros de depuração na console. Pode ser verificado do devtools.",
      tooltipRemainToken: "Define se o token do presest é salvo no metadado.",
      tooltipAboutThisScript: "Sobre este script",
      popupPresetAdded: "Presest adicionado.⇒ ",
      popupPresetUpdated: "Presest atualizado.⇒ "
    }
  };
  function renderStyledText(text) {
    const fragment = document.createDocumentFragment();
    const tagRegex = /\[redBold\](.*?)\[\/redBold\]/g;
    let lastIndex = 0;
    let match;
    while ((match = tagRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        appendTextWithBreaks(fragment, text.slice(lastIndex, match.index));
      }
      const span = document.createElement("span");
      span.className = "nai-text-red-bold";
      span.textContent = match[1];
      fragment.appendChild(span);
      lastIndex = tagRegex.lastIndex;
    }
    if (lastIndex < text.length) {
      appendTextWithBreaks(fragment, text.slice(lastIndex));
    }
    return fragment;
  }
  function appendTextWithBreaks(parent, text) {
    const parts = text.split("\n");
    parts.forEach((part, i) => {
      if (part) parent.appendChild(document.createTextNode(part));
      if (i < parts.length - 1) parent.appendChild(document.createElement("br"));
    });
  }
  class UIManager {
    langCode;
    panel;
    jsonMgr;
    _onDocClick;
    constructor(root) {
      this.langCode = this.getLangCode();
      this.panel = this.injectUI(root);
      this.jsonMgr = jsonManagerSingleton;
    }
    getLangCode() {
      if (window.__userLang) {
        if (window.__userLang.startsWith("ja")) return "ja";
        if (window.__userLang.startsWith("zh")) return "zh";
        if (window.__userLang.startsWith("es")) return "es";
        if (window.__userLang.startsWith("id")) return "id";
        if (window.__userLang.startsWith("pt")) return "pt";
        return "en";
      } else return "en";
    }
    injectUI(root) {
      const panelID = "nai-preset-panel-injected";
      if (root) {
        const panel = this.createPresetManagerUI();
        panel.id = panelID;
        root.insertAdjacentElement("afterend", panel);
        return panel;
      }
      return null;
    }
    destroy() {
      if (!this.panel) return;
      if (this._onDocClick) {
        document.removeEventListener("click", this._onDocClick, false);
        this._onDocClick = void 0;
      }
      if (this.panel.isConnected) this.panel.remove();
      this.panel = null;
    }
    createPresetManagerUI() {
      const panel = document.createElement("div");
      panel.className = "nai-preset-panel";
      panel.style.position = "relative";
      panel.innerHTML = `
            <div class="nai-preset-title">Prompt Preset / Wildcards Manager</div>
            <div class="nai-gear-wrap">
                <button class="nai-gear-btn" title="Settings">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                    <path d="M19.14 12.94a7.93 7.93 0 0 0 .05-.94 7.93 7.93 0 0 0-.05-.94l2.11-1.65a.5.5 0 0 0 .12-.65l-2-3.46a.5.5 0 0 0-.6-.22l-2.49 1a7.2 7.2 0 0 0-1.63-.94l-.38-2.65A.5.5 0 0 0 13.7 3h-3.4a.5.5 0 0 0-.49.41l-.38 2.65a7.2 7.2 0 0 0-1.63.94l-2.49-1a.5.5 0 0 0-.6.22l-2 3.46a.5.5 0 0 0 .12.65l2.11 1.65c-.04.31-.05.63-.05.94s.01.63.05.94l-2.11 1.65a.5.5 0 0 0-.12.65l2 3.46c.13.23.39.32.6.22l2.49-1c.5.4 1.05.72 1.63.94l.38 2.65c.05.24.25.41.49.41h3.4c.24 0 .44-.17.49-.41l.38-2.65c.58-.22 1.13-.54 1.63-.94l2.49 1a.5.5 0 0 0 .6-.22l2-3.46a.5.5 0 0 0-.12-.65l-2.11-1.65ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z"/>
                </svg>
            </button>
            </div>
            <div class="nai-popup">
                <div class="nai-popup-header">
                    <h3 style="margin:0;font-size:16px">Settings</h3>
                    <a href="https://github.com/NeviumX/NovelAI-Prompt-Preset-Manager?tab=readme-ov-file#features" target="_blank" class="nai-info-btn nai-has-tooltip">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                            <path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
                        </svg>
                        <div class="nai-tooltip"><div class="nai-tooltip-content" data-tooltip-key="tooltipAboutThisScript"></div><div class="nai-tooltip-arrow"></div></div>
                    </a>
                </div>
                <button class="nai-btn nai-set-import" style="width:100%;margin-bottom:8px">Import Preset</button>
                <button class="nai-btn nai-set-export" style="width:100%;margin-bottom:8px">Export Preset</button>
                <button class="nai-btn nai-set-clear"  style="width:100%;color:red">Clear All Preset</button>
                <label class="nai-remain-row nai-has-tooltip">
                    <input type="checkbox" id="nai-remain-check">
                    <span>Remain Preset Token</span>
                    <div class="nai-tooltip"><div class="nai-tooltip-content" data-tooltip-key="tooltipRemainToken"></div><div class="nai-tooltip-arrow"></div></div>
                </label>
                <label class="nai-remain-row nai-has-tooltip">
                    <input type="checkbox" id="nai-debug-mode-check">
                    <span>Enable Debug Logging</span>
                    <div class="nai-tooltip"><div class="nai-tooltip-content" data-tooltip-key="tooltipEnableDebugLog"></div><div class="nai-tooltip-arrow"></div></div>
                </label>
                <input type="file" accept=".json,.txt" class="nai-file-input" style="display:none">
            </div>

            <div class="nai-textarea-wrapper">
                <textarea class="nai-preset-textarea" placeholder="masterpiece, best quality, oil painting (medium)" spellcheck="false"></textarea>
                <div class="nai-textarea-overlay"></div>
            </div>

            <div class="nai-preset-errormsg"></div>

            <div class="nai-preset-controls">
                <input  class="nai-preset-input" placeholder="Preset name">
                <button class="nai-btn nai-btn-add">ADD</button>
                <button class="nai-btn nai-btn-clear">CLEAR</button>
                <button class="nai-btn nai-btn-toggle">▴</button>
            </div>

            <div class="nai-preset-list"></div>

            <div class="nai-preset-search">
                <div class="nai-preset-search-wrapper">
                    <input class="nai-preset-search-box" placeholder="Filter presets...">
                    <button class="nai-preset-search-clear">×</button>
                </div>
                
                <button class="nai-btn nai-preset-search-button">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                        <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                    </svg>
                </button>
                <button class="nai-btn nai-btn-list-toggle">▴</button>
            </div>
        `;
      panel.querySelectorAll(".nai-tooltip-content[data-tooltip-key]").forEach((el) => {
        const key = el.dataset.tooltipKey;
        const text = uiMessageTranslations[this.langCode][key];
        if (text) el.appendChild(renderStyledText(text));
      });
      const textarea = panel.querySelector(".nai-preset-textarea");
      const overlay = panel.querySelector(".nai-textarea-overlay");
      const presetInput = panel.querySelector(".nai-preset-input");
      const errorMsgDiv = panel.querySelector(".nai-preset-errormsg");
      const updateOverlay = () => {
        const text = textarea.value;
        overlay.innerHTML = "";
        const fragment = document.createDocumentFragment();
        const lines = text.split("\n");
        lines.forEach((line, index) => {
          fragment.appendChild(document.createTextNode(line));
          if (index < lines.length - 1) {
            const newlineSpan = document.createElement("span");
            newlineSpan.className = "newline-char";
            newlineSpan.textContent = "\\n";
            fragment.appendChild(newlineSpan);
            fragment.appendChild(document.createElement("br"));
          }
        });
        overlay.appendChild(fragment);
      };
      const syncScroll = () => {
        overlay.scrollTop = textarea.scrollTop;
        overlay.scrollLeft = textarea.scrollLeft;
      };
      const autoResizeTextarea = (ta) => {
        ta.style.height = "auto";
        const newHeight = ta.scrollHeight + 2 + "px";
        ta.style.height = newHeight;
        overlay.style.height = newHeight;
        syncScroll();
      };
      textarea.addEventListener("input", () => {
        autoResizeTextarea(textarea);
        updateOverlay();
      });
      textarea.addEventListener("scroll", syncScroll);
      updateOverlay();
      const list = panel.querySelector(".nai-preset-list");
      GM_listValues().filter((k) => k.startsWith(PREFIX)).forEach(
        (k) => {
          const presetName = k.slice(PREFIX.length);
          list.appendChild(this.makeListItem(presetName));
        }
      );
      const scrollItemIntoView = (item) => {
        if (!item) return;
        if (list.scrollHeight > list.clientHeight) {
          item.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      };
      const validationRe = /^[A-Za-z0-9_.-]+$/;
      const maxNameLength = 36;
      const validatePresetName = (name) => {
        if (name.length > maxNameLength) {
          return uiMessageTranslations[this.langCode].presetLengthError;
        }
        if (name.includes("__")) {
          return uiMessageTranslations[this.langCode].presetNameError;
        }
        if (name && !validationRe.test(name)) {
          return uiMessageTranslations[this.langCode].presetNameError;
        }
        return null;
      };
      presetInput.addEventListener("input", () => {
        const name = presetInput.value;
        const error = validatePresetName(name);
        if (error) {
          errorMsgDiv.textContent = error;
          errorMsgDiv.style.display = "block";
        } else {
          errorMsgDiv.textContent = "";
          errorMsgDiv.style.display = "none";
        }
      });
      const addBtn = panel.querySelector(".nai-btn-add");
      addBtn.onclick = () => {
        const btnFlashErr = () => {
          addBtn.style.animation = "Flash-Err 0.4s";
          setTimeout(() => addBtn.style.animation = "", 400);
        };
        const name = presetInput.value.trim();
        if (!name) {
          btnFlashErr();
          return;
        }
        const presetText = textarea.value;
        if (!presetText) {
          btnFlashErr();
          return;
        }
        if (name.includes("__")) {
          alert(
            messageTranslations[this.langCode].doubleUnderscoreError
          );
          btnFlashErr();
          return;
        }
        if (validatePresetName(name) !== null) {
          btnFlashErr();
          return;
        }
        const key = PREFIX + name;
        const alreadyExists = GM_getValue(key, null) !== null;
        GM_setValue(key, presetText);
        if (alreadyExists) {
          const item = [...list.children].find((el) => el.querySelector("span")?.textContent === name);
          if (item) {
            addBtn.style.animation = "Flash 0.4s";
            setTimeout(() => addBtn.style.animation = "", 400);
            scrollItemIntoView(item);
            item.style.animation = "Flash 0.4s";
            setTimeout(() => item.style.animation = "", 400);
          }
          this.showNotification(uiMessageTranslations[this.langCode].popupPresetUpdated + name);
        } else {
          const newItem = this.makeListItem(name);
          list.appendChild(newItem);
          addBtn.style.animation = "Flash 0.4s";
          setTimeout(() => addBtn.style.animation = "", 400);
          newItem.style.animation = "Flash 0.4s";
          scrollItemIntoView(newItem);
          setTimeout(() => newItem.style.animation = "", 400);
          this.showNotification(uiMessageTranslations[this.langCode].popupPresetAdded + name);
        }
        this.jsonMgr.updateDict();
        presetInput.value = "";
      };
      panel.querySelector(".nai-btn-clear").onclick = () => {
        textarea.value = "";
        presetInput.value = "";
        autoResizeTextarea(textarea);
        updateOverlay();
        errorMsgDiv.textContent = "";
        errorMsgDiv.style.display = "none";
      };
      panel.querySelector(".nai-btn-toggle").onclick = (e) => {
        const wrapper = panel.querySelector(".nai-textarea-wrapper");
        const hidden = wrapper.style.display === "none";
        wrapper.style.display = hidden ? "" : "none";
        e.target.textContent = hidden ? "▴" : "▾";
      };
      list.addEventListener("change", (e) => {
        const target = e.target;
        if (target.matches('input[type="checkbox"]')) {
          const item = target.closest(".nai-preset-item");
          const btn = item.querySelector(".nai-btn-remove");
          btn.style.display = target.checked ? "inline" : "none";
          if (target.checked) {
            const name = item.querySelector("span").textContent;
            const presetText = GM_getValue(PREFIX + name, "");
            textarea.value = presetText;
            autoResizeTextarea(textarea);
            updateOverlay();
            presetInput.value = name;
            const allCheckboxes = document.querySelectorAll('.nai-preset-item input[type="checkbox"]');
            const allBtns = document.querySelectorAll(".nai-btn-remove");
            allCheckboxes.forEach((el) => {
              if (el !== target) {
                el.checked = false;
              }
            });
            allBtns.forEach((el) => {
              if (el !== btn) {
                el.style.display = "none";
              }
            });
          }
        }
      });
      list.addEventListener("click", (e) => {
        const target = e.target;
        if (!target.matches(".nai-btn-remove")) return;
        e.stopPropagation();
        e.preventDefault();
        const item = target.closest(".nai-preset-item");
        const name = item.querySelector("span").textContent;
        if (!confirm(messageTranslations[this.langCode].confirmDeletePreset + name)) return;
        GM_deleteValue(PREFIX + name);
        item.remove();
        this.jsonMgr.updateDict();
      });
      const searchBox = panel.querySelector(".nai-preset-search-box");
      const searchBtn = panel.querySelector(".nai-preset-search-button");
      const searchClearBtn = panel.querySelector(".nai-preset-search-clear");
      const filterPresets = () => {
        const searchTerm = searchBox.value.toLowerCase().trim();
        const presetItems = list.querySelectorAll(".nai-preset-item");
        presetItems.forEach((item) => {
          const presetName = item.querySelector("span").textContent.toLowerCase();
          if (presetName.includes(searchTerm)) {
            item.style.display = "inline-flex";
          } else {
            item.style.display = "none";
          }
        });
      };
      searchBox.addEventListener("input", () => {
        filterPresets();
        searchClearBtn.style.display = searchBox.value ? "flex" : "none";
      });
      searchBtn.addEventListener("click", () => {
        this.refreshListItems();
        filterPresets();
      });
      searchClearBtn.addEventListener("click", () => {
        searchBox.value = "";
        filterPresets();
        searchClearBtn.style.display = "none";
        searchBox.focus();
      });
      panel.querySelector(".nai-btn-list-toggle").onclick = (e) => {
        const presetList = panel.querySelector(".nai-preset-list");
        const hidden = presetList.style.display === "none";
        presetList.style.display = hidden ? "" : "none";
        e.target.textContent = hidden ? "▴" : "▾";
      };
      const gearBtn = panel.querySelector(".nai-gear-btn");
      const popup = panel.querySelector(".nai-popup");
      gearBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isActive = popup.style.display === "block";
        popup.style.display = isActive ? "none" : "block";
        gearBtn.classList.toggle("active", !isActive);
      });
      const importBtn = panel.querySelector(".nai-set-import");
      const exportBtn = panel.querySelector(".nai-set-export");
      const clearBtn = panel.querySelector(".nai-set-clear");
      const fileInput = panel.querySelector(".nai-file-input");
      importBtn.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", () => {
        if (!fileInput.files || !fileInput.files[0]) return;
        const reader = new FileReader();
        let importCount = 0;
        reader.onload = () => {
          try {
            importCount = 0;
            const obj = JSON.parse(reader.result);
            Object.entries(obj).forEach(([name, prompt]) => {
              if (typeof prompt !== "string") return;
              const key = PREFIX + name;
              if (GM_getValue(key, null) === null) {
                GM_setValue(key, prompt);
                list.appendChild(this.makeListItem(name));
                importCount++;
              }
            });
          } catch (err) {
            alert(messageTranslations[this.langCode].importFailure + err.message);
            return;
          }
          if (importCount > 0) {
            debugLog(`[NovelAI Prompt Preset Manager]
Imported ${importCount} new preset(s)!`);
            alert(messageTranslations[this.langCode].importSuccess.replace("${importCount}", importCount.toString()));
            this.jsonMgr.updateDict();
          }
          fileInput.value = "";
        };
        reader.readAsText(fileInput.files[0]);
      });
      exportBtn.addEventListener("click", () => {
        const data = {};
        GM_listValues().filter((k) => k.startsWith(PREFIX)).forEach((k) => {
          const presetName = k.slice(PREFIX.length);
          data[presetName] = GM_getValue(k, "");
        });
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "nai-prompt-presets_" + ( new Date()).toLocaleString("sv-SE", { hour12: false }).replace(" ", "_").replaceAll(":", "-") + ".json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      });
      clearBtn.addEventListener("click", () => {
        if (!confirm(messageTranslations[this.langCode].confirmDeleteAllPresets)) return;
        GM_listValues().filter((k) => k.startsWith(PREFIX)).forEach((k) => GM_deleteValue(k));
        list.innerHTML = "";
        alert(messageTranslations[this.langCode].allPresetsDeleted);
        this.jsonMgr.updateDict();
      });
      this._onDocClick = (e) => {
        if (!panel.contains(e.target)) {
          popup.style.display = "none";
          gearBtn.classList.remove("active");
        }
      };
      document.addEventListener("click", this._onDocClick, false);
      const remainChk = panel.querySelector("#nai-remain-check");
      remainChk.checked = GM_getValue(TOKEN_REMAIN_TRG, false);
      remainChk.addEventListener("change", () => {
        GM_setValue(TOKEN_REMAIN_TRG, remainChk.checked);
        window.dispatchEvent(new CustomEvent("naiRemainUpdate", { detail: remainChk.checked }));
      });
      const debugChk = panel.querySelector("#nai-debug-mode-check");
      debugChk.checked = GM_getValue(DEBUG_MODE_TRG, false);
      debugChk.addEventListener("change", () => {
        GM_setValue(DEBUG_MODE_TRG, debugChk.checked);
        window.dispatchEvent(new CustomEvent("naiDebugUpdate", { detail: debugChk.checked }));
      });
      const focusableSelector = '.nai-btn, .nai-preset-search-button, .nai-preset-search-clear, .nai-gear-btn, .nai-preset-panel input[type="checkbox"], .nai-btn-remove';
      panel.addEventListener("mousedown", (e) => {
        const target = e.target.closest(focusableSelector);
        if (target) {
          target.setAttribute("data-mouse-clicked", "true");
        }
      }, true);
      panel.addEventListener("blur", (e) => {
        const target = e.target.closest(focusableSelector);
        if (target) {
          target.removeAttribute("data-mouse-clicked");
        }
      }, true);
      return panel;
    }
makeListItem(name) {
      const wrapper = document.createElement("label");
      wrapper.className = "nai-preset-item";
      wrapper.innerHTML = `
            <input type="checkbox">
            <span>${name}</span>
            <button class="nai-btn-remove">×</button>
            `;
      return wrapper;
    }
refreshListItems() {
      if (!this.panel) return;
      const list = this.panel.querySelector(".nai-preset-list");
      const presetItems = list.querySelectorAll(".nai-preset-item");
      presetItems.forEach((item) => item.remove());
      GM_listValues().filter((k) => k.startsWith(PREFIX)).forEach(
        (k) => {
          const presetName = k.slice(PREFIX.length);
          list.appendChild(this.makeListItem(presetName));
        }
      );
    }
showNotification(message) {
      if (!this.panel) return;
      const oldNotification = this.panel.querySelector(".nai-preset-notification");
      if (oldNotification) {
        oldNotification.remove();
      }
      const notification = document.createElement("div");
      notification.className = "nai-preset-notification";
      notification.textContent = message;
      this.panel.appendChild(notification);
      const addBtn = this.panel.querySelector(".nai-btn-add");
      if (addBtn) {
        const notifRect = notification.getBoundingClientRect();
        const btnRect = addBtn.getBoundingClientRect();
        const panelRect = this.panel.getBoundingClientRect();
        const newTop = btnRect.top - panelRect.top - notifRect.height - 17;
        const panelPaddingLeft = 15;
        const panelPaddingRight = 15;
        const centeredLeft = btnRect.left - panelRect.left + btnRect.width / 2 - notifRect.width / 2;
        const minLeft = panelPaddingLeft;
        const maxLeft = panelRect.width - panelPaddingRight - notifRect.width;
        const newLeft = Math.min(maxLeft, Math.max(minLeft, centeredLeft));
        notification.style.top = `${newTop}px`;
        notification.style.left = `${newLeft}px`;
      } else {
        notification.style.top = "10px";
        notification.style.right = "15px";
      }
      setTimeout(() => {
        if (notification.isConnected) {
          notification.remove();
        }
      }, 1500);
    }
  }
  class PromptBoxObserver {
    map;
    mo;
    constructor() {
      this.map = new Map();
      this.mo = new MutationObserver((m) => this.handle(m));
      this.start();
    }
    start() {
      this.mo.observe(document.documentElement, { childList: true, subtree: true });
    }
    attach(root) {
      const prev = this.map.get(root);
      if (prev && !prev.panel?.isConnected) {
        prev.destroy();
        this.map.delete(root);
      }
      if (!this.map.has(root)) {
        const ui = new UIManager(root);
        this.map.set(root, ui);
      }
    }
    detach(root) {
      const ui = this.map.get(root);
      if (!ui) return;
      ui.destroy();
      this.map.delete(root);
    }
    handle(muts) {
      muts.forEach((m) => {
        m.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          n.querySelectorAll?.(
            ".image-gen-prompt-main"
          ).forEach((el) => {
            this.attach(el);
          });
        });
        m.removedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          n.querySelectorAll?.(
            ".image-gen-prompt-main"
          ).forEach((el) => {
            this.detach(el);
          });
        });
      });
    }
  }
  (function() {
    GM_addStyle(cssString);
    if (typeof JSZip !== "undefined") {
      unsafeWindow.JSZip = JSZip;
      debugLog("[PresetMgr] JSZip successfully attached to page context (unsafeWindow).");
    } else {
      console.error("[PresetMgr] JSZip was not attached to page context (unsafeWindow)!");
    }
    if (typeof MessagePack !== "undefined") {
      unsafeWindow.MessagePack = MessagePack;
      debugLog("[PresetMgr] MessagePack successfully attached to page context (unsafeWindow).");
    } else {
      console.error("[PresetMgr] MessagePack was not attached to page context (unsafeWindow)!");
    }
    const userLang = navigator.languages && navigator.languages[0] || navigator.language || "en";
    window.__userLang = userLang;
    window.__naiPmObserver ?? (window.__naiPmObserver = new ProseMirrorObserver(jsonManagerSingleton));
    window.__naiPromptObserver ?? (window.__naiPromptObserver = new PromptBoxObserver());
    const mediaQuery = window.matchMedia("(max-width: 900px)");
    const handleLayoutChange = (e) => {
      if (window.__naiPromptObserver && window.__naiPromptObserver.map) {
        window.__naiPromptObserver.map.forEach((uiManager) => {
          uiManager.refreshListItems();
        });
      }
    };
    mediaQuery.addEventListener("change", handleLayoutChange);
  })();

})();