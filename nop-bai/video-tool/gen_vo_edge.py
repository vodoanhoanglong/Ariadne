# Voiceover with Microsoft Edge neural TTS (vi-VN-NamMinhNeural) + per-word timings for karaoke captions.
# Usage: python gen_vo_edge.py lines.json outdir
import asyncio, json, os, random, re, subprocess, sys, time, unicodedata
import edge_tts

VOICE = os.environ.get('VOICE', 'vi-VN-NamMinhNeural')
RATE = os.environ.get('RATE', '+4%')
lines = json.load(open(sys.argv[1], encoding='utf-8'))
out = sys.argv[2]
os.makedirs(out, exist_ok=True)

def norm(w):
    w = unicodedata.normalize('NFC', w.lower())
    return re.sub(r'[^\w]', '', w)

async def synth(text, mp3):
    c = edge_tts.Communicate(text, VOICE, rate=RATE, boundary='WordBoundary')
    words = []
    with open(mp3, 'wb') as f:
        async for ch in c.stream():
            if ch['type'] == 'audio':
                f.write(ch['data'])
            elif ch['type'] == 'WordBoundary':
                words.append({'t': ch['offset'] / 1e7, 'd': ch['duration'] / 1e7, 'w': ch['text']})
    if os.path.getsize(mp3) == 0:
        raise RuntimeError('empty audio')
    return words

def align(cap_words, bw):
    """Map each caption word to a start time using the spoken word boundaries."""
    res = []; j = 0
    for i, cw in enumerate(cap_words):
        n = norm(cw)
        k = j
        while k < len(bw) and norm(bw[k]['w']) != n and k - j < 6:
            k += 1
        if k < len(bw) and norm(bw[k]['w']) == n:
            res.append(bw[k]['t']); j = k + 1
        else:
            res.append(bw[j]['t'] if j < len(bw) else (res[-1] + 0.25 if res else 0)); j = min(j + 1, len(bw))
    # keep monotonic
    for i in range(1, len(res)):
        if res[i] < res[i - 1]: res[i] = res[i - 1]
    return res

meta = json.load(open(f'{out}/timings.json')) if os.path.exists(f'{out}/timings.json') else {}
for l in lines:
    lid = l['id']
    text = l.get('tts') or re.sub(r'\s+', ' ', l['cap'].replace('*', '').replace('|', ' ')).strip()
    key = text + '|' + VOICE + '|' + RATE
    wav = f'{out}/{lid}.wav'
    if lid in meta and meta[lid].get('key') == key and os.path.exists(wav):
        continue
    mp3 = f'{out}/{lid}.mp3'
    for attempt in range(40):
        try:
            bw = asyncio.run(synth(text, mp3)); break
        except Exception as e:
            wait = min(75, 5 * (attempt + 1)) + random.random() * 5
            print(f'{lid}: retry {attempt + 1} in {wait:.0f}s ({type(e).__name__})', flush=True)
            time.sleep(wait)
    else:
        sys.exit(f'failed {lid}')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', mp3, '-af',
                    'areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-1.5:LRA=7',
                    '-ar', '48000', '-ac', '2', wav], check=True)
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav]))
    cap_words = l['cap'].replace('*', '').replace('|', ' ').split()
    meta[lid] = {'key': key, 'dur': round(dur, 3), 'words': [round(x, 3) for x in align(cap_words, bw)], 'spoken': [b['w'] for b in bw]}
    json.dump(meta, open(f'{out}/timings.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'{lid}: {dur:.2f}s, {len(bw)} words', flush=True)
    time.sleep(1.5)
print('done', round(sum(m['dur'] for m in meta.values()), 1), 's total')
