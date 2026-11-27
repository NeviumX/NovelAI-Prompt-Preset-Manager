import * as CONST from '../constants';
import { debugLog } from './debugLog';

export class JsonManager {
    TARGET_PATH: string;
    _dictCache: Record<string, string>;
    _patchInstalled?: boolean;

    constructor() {
        this.TARGET_PATH = '/ai/generate-image';
        this._dictCache = this.buildDict();
        this.installPatch();
    }
    /* GM_storage → {TOKEN: "value"} */
    buildDict(): Record<string, string> {
        const dict: Record<string, string> = {};
        GM_listValues()
            .filter(k => k.startsWith(CONST.PREFIX))
            .forEach(k => dict[k.slice(CONST.PREFIX.length)] = GM_getValue(k, ''));
        debugLog('[NovelAI Prompt Preset Manager] Preset dict built.');
        return dict;
    }
    /* ページ側へ JS を注入 */
    installPatch(): void {
        if (this._patchInstalled) return;
        this._patchInstalled = true;

        const TARGET = this.TARGET_PATH;
        const naiRemainValue = GM_getValue(CONST.TOKEN_REMAIN_TRG, false);
        const debugModeValue = GM_getValue(CONST.DEBUG_MODE_TRG, false);
        const initialDict = JSON.stringify(this._dictCache)
            .replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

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

        const scr = document.createElement('script');
        scr.textContent = patchCode;
        document.documentElement.appendChild(scr);
        scr.remove();
        debugLog('[NovelAI Prompt Preset Manager] Patches installed to handle JSON/PNG/WebP.');
    }
    updateDict(): void {
        this._dictCache = this.buildDict();
        unsafeWindow.dispatchEvent(
            new CustomEvent('naiPresetUpdate', { detail: this._dictCache })
        );
    }
    getDict(): Record<string, string> {
        return this._dictCache;
    }
}
export const jsonManagerSingleton = new JsonManager();