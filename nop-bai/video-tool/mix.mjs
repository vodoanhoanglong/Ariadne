// Mixes voiceover, SFX and ducked background music, then encodes the final MP4.
import fs from 'fs';
import { execFileSync } from 'child_process';

const dir = process.argv[2] || 'frames2';
const out = process.argv[3] || 'Ariadne_Demo_v2.mp4';
const fps = Math.round(fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length / JSON.parse(fs.readFileSync(dir + '/audio.json', 'utf8')).duration);
const a = JSON.parse(fs.readFileSync(`${dir}/audio.json`, 'utf8'));
const dur = a.duration;
execFileSync(process.execPath, ['music.mjs', String(Math.ceil(dur) + 1)], { stdio: 'inherit' });

const inputs = ['-framerate', String(fps), '-i', `${dir}/%06d.jpg`, '-i', 'music.wav'];
const parts = []; const vo = []; const fx = [];
let idx = 2;
for (const v of a.vo) {
  inputs.push('-i', `${process.env.VO_DIR || 'vo'}/${v.id}.wav`);
  const ms = Math.round(v.t * 1000);
  const tempo = v.speed && v.speed !== 1 ? `atempo=${v.speed},` : '';
  parts.push(`[${idx}:a]${tempo}adelay=${ms}|${ms}[v${idx}]`); vo.push(`[v${idx}]`); idx++;
}
for (const s of a.sfx) {
  inputs.push('-i', s.type === 'click' ? 'sfx_click.wav' : 'sfx_whoosh.wav');
  const ms = Math.max(0, Math.round((s.t - (s.type === 'whoosh' ? 0.15 : 0)) * 1000));
  const vol = (s.type === 'click' ? 0.32 : 0.22) * (s.vol ?? 1);
  parts.push(`[${idx}:a]volume=${vol},adelay=${ms}|${ms}[f${idx}]`); fx.push(`[f${idx}]`); idx++;
}
parts.push(`${vo.join('')}amix=inputs=${vo.length}:normalize=0[vo]`);
parts.push(`${fx.join('')}amix=inputs=${fx.length}:normalize=0[fx]`);
parts.push(`[vo]apad=whole_dur=${(dur + 1).toFixed(3)},asplit=2[vo1][vosc]`);
parts.push(`[1:a]volume=0.15[mus]`);
parts.push(`[mus][vosc]sidechaincompress=threshold=0.015:ratio=5:attack=20:release=450[musd]`);
parts.push(`[vo1][fx][musd]amix=inputs=3:normalize=0,atrim=0:${dur.toFixed(3)},loudnorm=I=-15:TP=-1.5:LRA=9[aout]`);
fs.writeFileSync('mix.filter', parts.join(';\n'));
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs,
  '-filter_complex_script', 'mix.filter', '-map', '0:v', '-map', '[aout]',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out], { stdio: 'inherit' });
console.log('wrote', out, 'duration', dur);
