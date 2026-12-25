"""Speaks every line of banter.ts in English (a few greetings in Hindi), one funny voice per fighter.

Uses the open Kokoro-82M voice model (Apache 2.0), so the recordings may be published.
  python3.12 -m venv venv && venv/bin/pip install kokoro-onnx soundfile
  Download kokoro-v1.0.int8.onnx and voices-v1.0.bin from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
  venv/bin/python scripts/build-voices.py kokoro-v1.0.int8.onnx voices-v1.0.bin [speaker]
With a speaker, for example rahul, only those lines are recorded and all others stay as they are.
Needs node and ffmpeg.
"""
import json, pathlib, re, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "assets/sounds/voices"
out.mkdir(parents=True, exist_ok=True)
# voice, language, speed, pitch: generic cartoon voices that do not imitate anybody.
cast = {
    "chai": ("bm_george", "en-gb", 0.98, 1.05),
    "rival": ("am_puck", "en-us", 1.0, 1.1),
    "scout": ("af_bella", "en-us", 1.0, 1.12),
    "santa": ("am_santa", "en-us", 0.98, 0.95),
    "rahul": ("am_michael", "en-us", 1.02, 1.06),
    "modi": ("hm_omega", "en-us", 0.94, 1.0),
    "announcer": ("am_fenrir", "en-us", 0.95, 0.97),
    "panda": ("af_heart", "en-us", 1.0, 1.25),
}
node = """
const ts=require('typescript'),fs=require('fs');const m={exports:{}};
new Function('module','exports','require',ts.transpileModule(fs.readFileSync('src/game/podium/banter.ts','utf8'),{compilerOptions:{module:1}}).outputText)(m,m.exports,require);
console.log(JSON.stringify(m.exports.lines));"""
lines = json.loads(subprocess.check_output(["node", "-e", node], cwd=root))
script = {f"{hero}-{event}-{i}": (hero, text) for hero, events in lines.items() for event, texts in events.items() for i, text in enumerate(texts)}
script["announcer-win"] = ("announcer", "You are the winner!")
script["announcer-lose"] = ("announcer", "You lost! Try again!")
script["panda-bamboo"] = ("panda", "Hey! That is my bamboo!")
# Spellings that look funny on screen but read badly aloud.
spoken = {"MY HAIR!": "My hair!", "Merry BOOM!": "Merry boom!", "Ho ho no!": "Ho, ho, no!", "Ho ho… ow!": "Ho, ho, ow!", "Ho ho ho! Gift time!": "Ho, ho, ho! Gift time!",
          "Tea break, please…": "Tea-break, please."}
# These are Hindi, so they are read as Hindi.
hindi = {"Namaste!": "नमस्ते!", "Arre bhai!": "अरे भाई!", "Wah! Kya baat hai!": "वाह! क्या बात है!"}

model = Kokoro(sys.argv[1], sys.argv[2])
total = 0
for old in out.glob("*.m4a"):
    if old.stem not in script: old.unlink()
for name, (who, text) in script.items():
    if len(sys.argv) > 3 and who != sys.argv[3]: continue
    voice, lang, speed, pitch = cast[who]
    say, lang = hindi.get(text) or spoken.get(text, text).replace("…", "."), "hi" if text in hindi else lang
    # English rules misread "dhokla", so its real Hindi sounds go in where a well-known word stood.
    sounds = "dhokla" in say.lower()
    if sounds:
        say = model.tokenizer.phonemize(re.sub("dhokla", "banana", say, flags=re.I), lang)
        assert "bɐnˈænə" in say
        say = say.replace("bɐnˈænə", "ɖʰˈoːklaː")
    audio, rate = model.create(say, voice=voice, speed=speed / pitch, lang=lang, is_phonemes=sounds)
    loud = np.flatnonzero(np.abs(audio) > 0.015 * np.abs(audio).max())
    audio = audio[max(0, loud[0] - int(rate * 0.015)):loud[-1] + int(rate * 0.08)]
    # Even out the loudness, then round off any peaks.
    audio = np.tanh(audio / np.sqrt(np.mean(audio ** 2)) * 0.2) * 0.95
    with tempfile.NamedTemporaryFile(suffix=".wav") as temp:
        sf.write(temp.name, audio, rate)
        # Resampling at a changed rate shifts the pitch; the slower speech above cancels the change of speed.
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", temp.name, "-af", f"asetrate={int(rate * pitch)},aresample=32000,afade=t=out:st={len(audio) / rate / pitch - 0.05:.3f}:d=0.05",
                        "-ac", "1", "-c:a", "aac", "-b:a", "56k", str(out / f"{name}.m4a")], check=True)
    total += len(audio) / rate / pitch
names = sorted(script)
(root / "src/game/podium/voice-files.ts").write_text(
    "/** Written by scripts/build-voices.py: one recording for each spoken line. */\nexport const voiceFiles = {\n"
    + "".join(f'  "{n}": require("../../../assets/sounds/voices/{n}.m4a"),\n' for n in names)
    + "} as const satisfies Record<string, number>;\nexport type VoiceName = keyof typeof voiceFiles;\n")
print(f"Wrote {len(names)} spoken lines, {total:.0f} seconds")
