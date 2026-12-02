"""Make the game's sound files from Kenney's CC0 sound packs.

Kenney's packs (kenney.nl, CC0, no credit needed; we credit anyway in client/assets/sfx/CREDITS.md):
Impact Sounds, RPG Audio, Interface Sounds, Sci-fi Sounds.
Get them from kenney.nl, or from a copy such as github.com/kapishdima/soundcn (assets/kenney_*).

  python3 tools/sfx/build.py /path/to/folder-with-kenney_*-folders

Each pick is trimmed (the silence at the start goes, so it plays right on the hit), made
mono, leveled to the same loudness, and saved as .ogg and .mp3 (Safari) in client/assets/sfx/.
"""
import os, subprocess, sys

PICKS = {
    # name in the game: (pack, file)
    'hit1': ('impact-sounds', 'impactPunch_medium_000'), 'hit2': ('impact-sounds', 'impactPunch_medium_001'), 'hit3': ('impact-sounds', 'impactPunch_medium_002'),
    'crit1': ('impact-sounds', 'impactPunch_heavy_000'), 'crit2': ('impact-sounds', 'impactPunch_heavy_001'),
    'hurt1': ('impact-sounds', 'impactPunch_heavy_003'), 'hurt2': ('impact-sounds', 'impactPunch_heavy_004'),
    'kill1': ('impact-sounds', 'impactSoft_heavy_000'), 'kill2': ('impact-sounds', 'impactSoft_heavy_001'), 'kill3': ('impact-sounds', 'impactSoft_heavy_002'),
    'slice1': ('rpg-audio', 'knifeSlice'), 'slice2': ('rpg-audio', 'knifeSlice2'), 'chop': ('rpg-audio', 'chop'),
    'plate1': ('impact-sounds', 'impactPlate_heavy_000'), 'plate2': ('impact-sounds', 'impactPlate_heavy_001'),
    'clink1': ('impact-sounds', 'impactPlate_light_000'), 'clink2': ('impact-sounds', 'impactPlate_light_001'), 'clink3': ('impact-sounds', 'impactPlate_light_002'),
    'stone1': ('impact-sounds', 'impactMining_000'), 'stone2': ('impact-sounds', 'impactMining_001'), 'stone3': ('impact-sounds', 'impactMining_002'),
    'boom1': ('sci-fi-sounds', 'explosionCrunch_000'), 'boom2': ('sci-fi-sounds', 'explosionCrunch_001'), 'boom3': ('sci-fi-sounds', 'explosionCrunch_002'),
    'rumble': ('sci-fi-sounds', 'lowFrequency_explosion_000'),
    'slime1': ('sci-fi-sounds', 'slime_000'), 'slime2': ('sci-fi-sounds', 'slime_001'),
    'bone1': ('impact-sounds', 'impactWood_light_000'), 'bone2': ('impact-sounds', 'impactWood_light_001'), 'bone3': ('impact-sounds', 'impactWood_light_002'),
    'thud1': ('impact-sounds', 'impactWood_heavy_000'), 'thud2': ('impact-sounds', 'impactWood_heavy_001'),
    'spike': ('impact-sounds', 'impactMetal_light_000'),
    'coins1': ('rpg-audio', 'handleCoins'), 'coins2': ('rpg-audio', 'handleCoins2'),
    'cloth1': ('rpg-audio', 'cloth1'), 'cloth2': ('rpg-audio', 'cloth2'), 'cloth3': ('rpg-audio', 'cloth3'),
    'latch': ('rpg-audio', 'metalLatch'), 'click': ('rpg-audio', 'metalClick'),
    'zap': ('sci-fi-sounds', 'laserSmall_000'),
    'step1': ('impact-sounds', 'footstep_concrete_000'), 'step2': ('impact-sounds', 'footstep_concrete_001'),
    'step3': ('impact-sounds', 'footstep_concrete_002'), 'step4': ('impact-sounds', 'footstep_concrete_003'),
    'select1': ('interface-sounds', 'select_001'), 'select2': ('interface-sounds', 'select_002'), 'tick': ('interface-sounds', 'tick_001'),
}

LONG = {'rumble': 1.4, 'slime2': 0.7}   # cut these to this many seconds (with a fade)

def main(src):
    out = os.path.join(os.path.dirname(__file__), '..', '..', 'client', 'assets', 'sfx')
    os.makedirs(out, exist_ok=True)
    for name, (pack, f) in PICKS.items():
        path = os.path.join(src, 'kenney_' + pack, f + '.ogg')
        cut = LONG.get(name)
        af = 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5:LRA=11'
        if cut: af += f',atrim=0:{cut},afade=t=out:st={cut - 0.4}:d=0.4'
        for ext, codec in (('ogg', ['-c:a', 'libvorbis', '-q:a', '3']), ('mp3', ['-c:a', 'libmp3lame', '-b:a', '64k'])):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-ac', '1', '-ar', '44100', '-af', af, *codec, os.path.join(out, f'{name}.{ext}')], check=True)
    print(len(PICKS), 'sounds in', os.path.normpath(out))

if __name__ == '__main__':
    main(sys.argv[1])
