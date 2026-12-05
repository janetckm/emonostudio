# EMONO

POETIC ARCHIVE

A local browser studio for playing a DIY CGDA viola alongside an orchestral accompaniment.

In dark mode, open **Studio tools → Dark mode color** and click a color dot to choose **Blue**, **Violet**, **Rose**, **Emerald**, or **Amber**. A ring marks the selected color; hover over a dot to see its name. The interface accents, glow, particle strings and background follow your palette. Your choice is saved on this device and restored when returning from light mode.

Choose **Studio tools → Dark mode background → Full black** for a pure black background, or **Atmospheric** for the existing tinted background and soft glow. Both retain the floating stars and light rays. The background choice is saved separately from the color palette; Atmospheric remains the default.

## Run

Double-click `start.bat`, or install Node.js 22.13 or newer and run `npm install --ignore-scripts` and `npm run dev` in this folder. Open the localhost address shown in the terminal in Chrome or Edge. `npm run build` creates a production build. The start command builds and serves the app; restart it after editing source files.

## Use

1. The bundled **Beyond - 海闊天空 Boundless Oceans, Vast Skies (1993)** MIDI (`ref_midi/beyond.mid`) loads automatically. **Load Beyond** in Studio tools restores it after importing another MIDI / ABC melody. Select the lead track if the file contains several instruments.
2. In Studio tools, choose **String guide**, **Sheet music**, or **Particle field**. Choosing a view closes Studio tools to reveal it. Both MIDI and ABC files support Sheet music; MIDI notation is a melody transcription rounded to sixteenth notes, with rests and ties. Simultaneous MIDI notes use the highest lead note. Playback retains the original performance timing. Notation follows your selected track and pitch.
3. Open **Split stems**, drop a finished track, and press Separate into two parts. You get the vocals and the instrumental back as two playable cards.
4. **Beyond · Orchestral with melody** (`ref_midi/beyond_orchestral-withMelody.mp3`) preloads automatically. In **Studio tools → Your accompaniment → Instrumental version**, choose **Beyond · Pure instrumental** (`ref_midi/beyond_pure_instrumental.mp3`) or **Beyond · Original instrumental** (`ref_midi/beyond_original_instrument.mp3`). You can also send a separated instrumental to the studio or import your own audio; it appears as an imported option in the dropdown. Set the start offset in seconds: positive delays the audio; negative skips into the audio. Loading audio does not start playback.
5. Connect a pickup via a USB instrument audio interface. Allow microphone access and select the correct input. Monitoring defaults to off; recordings still include live input. Use headphones or your interface’s direct monitoring.
6. Press the main Play button to play MIDI and instrumental together. The **MIDI** button beside it plays or pauses the melody alone; choosing it during combined playback switches to MIDI only. MIDI-only playback keeps its mode when seeking, restarting, looping, or changing tempo/pitch. The **Instrumental** play button in the row below plays the audio alone while the MIDI stays paused. It can also pause the instrumental during combined playback. Main Play resumes both using the saved alignment. Slow down the tempo to practice. Press Record to capture a stereo mix, then Stop to encode it as a 192 kbps MP3. The recording is saved automatically in **Emotion archive**, with the date and time you started recording.
7. Open **Emotion archive** from the experience menu. Use the emotion filters to browse recordings by feeling, or choose **All** to see everything. Each filter shows an entry count; saved custom tags appear automatically. Choose a suggested emotion or type your own tag, add a personal reflection, and press **Save reflection**. Listen back or download the MP3 anytime. Audio and saved reflections remain after a reload in the same browser on this device.

The MIDI card includes a **First chorus · m:ss** marker. **Go to chorus** seeks to that note; the current-note card highlights **FIRST CHORUS** when it arrives. For other MIDI files, seek or play to the chorus and choose **Mark current note**, or enter its time to snap to the nearest note onset. The marker follows tempo and pitch changes and is saved per melody track in this browser. Clear its time to remove it.

The **Start timestamp · m:ss** input above the instrumental volume lets you enter the matching point in the instrumental, such as **2:07** or **2:07.250**. Press Enter or leave the input to align that point with the marked MIDI chorus note. Without a chorus marker, it aligns with the current MIDI position. The alignment is saved automatically for this instrumental and stays consistent when changing tempo. After setting both points, use **Go to chorus** to check them together.

Choose **Sync both from 0:00** to return both tracks to the beginning and save a zero-offset alignment. It overrides the timestamp alignment while keeping the chorus marker available. Playback resumes in the current mode if it was running; otherwise, press the main Play button to start both tracks together.

The main Instrumental card includes **Offset · seconds**, synchronized with Studio tools: positive values delay the instrumental, and negative values skip ahead. Use **Minimize** on either MIDI or Instrumental to collapse that card, or minimize **Playback controls** to hide both. These choices are remembered in this browser; the full group starts minimized on small screens. String labels (including a fifth E string when configured) sit in a compact dock above the transport, beneath the incoming notes and play line.

The archive includes `archive_emo/20261121_record.mp3` as **Relief after assignments**, dated **21 November 2026**, tagged **relief**, with the reflection **working on assignments** and best moment **2:07**. Click the **Best moment 2:07** timestamp button to jump to that time and start playing, including while the song is already playing. **Play song** also starts at the saved best moment; native audio controls let you seek anywhere. Edit the **Best moment · m:ss** field or play the song and press **Mark current time**, then **Save reflection** to keep the timestamp with its tag and text. Timestamps must fall within the recording. Four additional sample entries demonstrate different feelings and reflections; each is labeled as a sample using the same November 21 audio. Included entries are added once per browser, and saved edits survive reloads without being overwritten. The audio is bundled once; sample entries share that asset.

Space plays / pauses; R starts / stops recording when focus is outside an interactive control.

The bottom playback panel has a second **Instrumental** row directly below the main controls, with its own play/pause button, position bar, and elapsed/total audio time. Before playing, drag this bar to choose where the audio starts. During playback it follows the instrumental's position; dragging pauses while you choose a point and resumes on release if playback was running. It adjusts the accompaniment offset relative to the current MIDI time and displays positions in the original audio file's seconds, including when instrumental speed changes. The offset field in Studio tools reflects that adjustment. Slider and offset edits automatically save the synchronization point for each instrumental in this browser. Switching versions or reloading restores that version's alignment; reimporting the same custom audio restores its saved point too. Tempo changes preserve the selected MIDI/audio pair. Listening to the instrumental alone does not change the saved alignment. The main page's **Instrumental** card retains the volume slider, synchronized with the accompaniment mixer in Studio tools, affecting both playback and the recording mix.

MIDI melodies default to **Soft music box**, a gentle ringing sound with a rounded attack and softly decaying overtones. Choose **MIDI sound** in the main MIDI card or Studio tools to switch to the previous **Expressive strings** tone, with its bow-like attack, gentle vibrato and short stereo room ambience. Both selectors stay synchronized, and your choice is remembered in this browser. The sound applies to MIDI / ABC melodies and connected MIDI notes and is included in recordings. The Guide melody slider adjusts its level. Tuning references and metronome clicks keep their clear, steady tone.

The main interface and **Studio tools** both have synchronized controls for **MIDI melody** and **Instrumental**. MIDI tempo is in BPM (20–330, covering the detected 40–220 BPM range at 50–150% instrumental speed); instrumental tempo is a percentage of the original speed (50–150%, with 100% unchanged). Both tempo fields accept decimals, such as **96.2%** or **77.5 BPM**. MIDI pitch supports −36 to +36 semitones; instrumental pitch supports −12 to +12. Instrumental tempo preserves pitch; instrumental pitch changes preserve tempo. Changing accompaniment resets its own tempo and pitch and restores its saved synchronization point (zero offset until one is saved). The guide and metronome follow MIDI tempo and transposition. The seek bar uses a shared elapsed-time timeline, and live changes resume at that elapsed position.

After bundled, imported, or separated instrumental audio loads, **Sync MIDI tempo to instrumental beat** estimates its BPM locally and matches the MIDI tempo. Changing instrumental speed also updates MIDI tempo while sync is enabled. Studio tools shows the estimate and an editable **Instrumental BPM · original speed** field for correction. If no clear steady beat is found, the MIDI tempo stays unchanged until you supply a BPM. Editing MIDI tempo switches to manual control; **Original MIDI tempo** restores the score's imported tempo and turns sync off. Enable sync again to follow the accompaniment. Detection compares repeating energy onsets in up to three 24-second sections in a worker and uses the score tempo to resolve similar half/double-time candidates. It estimates steady tempo, not song structure or exact beat alignment; use the accompaniment start offset for the introduction. Recordings with changing tempo can still drift.

**Automatically lower MIDI pitch to fit my strings** chooses the smallest downward shift that puts all melody notes within the configured first-position guide, searching up to three octaves down. If no complete fit exists, it picks the shift with the fewest unsupported notes and reports the remainder. It runs when a score, melody track, or instrument tuning changes. Editing MIDI pitch switches to manual control; **Original** restores the original pitch. The instrumental pitch stays under your control, so you can transpose it too when needed to keep the duet in the same key.

In **Instrument setup**, choose **1–8 strings** and set each string's open note (C1–C7), in the order you want them displayed. The saved preset is four-string CGDA; **Restore CGDA · 4 strings** returns to it. The particle field, string ribbon, current-note cue, upcoming cards, and tuning references all follow your configuration. Custom order and repeated open notes are supported. Tuning is saved in this browser; finger guidance covers 0–7 semitones above each open string.

## Reading the note guide

The large cue shows the note to play, its string, and the finger to use. **0** means an open string. String guide shows a 3D string ribbon in a dedicated pane above the playback controls, with incoming notes labeled by finger and pitch. Sheet music shows a scrollable score in the same area. Scroll vertically through the full score, or horizontally on smaller screens; arrow keys and Page Up / Down work when the score pane is focused. Dark mode uses light notation on dark paper, and light mode uses dark notation on light paper.

Choose **Enter the strings** to start with **Beyond**. Its **Vocal Melody** track has an original tempo of **77 BPM** in **F major**; the original timing includes about 21 seconds before the first vocal note. Automatic matching adjusts tempo to the loaded instrumental's estimated beat and lowers the MIDI pitch to fit your strings. Studio tools retains the original tempo and pitch options. Use the seek control to reach the melody sooner. Open **Studio tools** for MIDI / ABC import, melody track selection, transpose, all four guide views, accompaniment upload and mixing, audio / MIDI input, and pickup cleanup. The **☰** experience menu opens stem splitting, recordings, instrument tuning and fingering guidance, or help. Playback, seeking, tempo, loop, metronome, recording, and MP3 export stay available at the bottom. **MIDI sound on / off** mutes only MIDI melody playback, including connected MIDI notes. Instrumental audio, pickup monitoring and metronome stay audible, and the recording mix remains intact. Turning MIDI sound back on restores the Guide melody volume. Menus support Escape, keyboard focus, and scrolling on small screens.

Click **Full screen** in Studio tools to hide the browser chrome while retaining the entire app and its menus. Click **Exit full screen** in Studio tools or press Escape to return. If native fullscreen is unavailable, the app continues in its full-page layout. String-guide and note-name views include upcoming cards; the particle view places that guidance on the falling notes and the current-note panel.

## Pickup input and noise cleanup

Connect the pickup to an audio interface’s instrument / Hi-Z input, then press **Connect audio** and allow microphone access. Choose the interface in the device menu and choose **Input 1 / left** or **Input 2 / right** to match its socket. Select **Both / stereo** for a stereo source. Enable **Hear my instrument** to listen through headphones.

**Clean up pickup sound** is enabled by default and applies to monitoring and recordings. It reduces low rumble, notches 50 Hz or 60 Hz electrical hum and its second harmonic, filters high-frequency hiss, softly gates noise between notes, and limits loud peaks. Choose the hum frequency that matches your power supply; choose Off if the filter affects the tone. Raise the noise gate toward −25 dB to suppress more idle noise, or lower it toward −70 dB to preserve quiet notes. The stronger hiss filter softens the instrument’s brightness. Disable cleanup to compare the original sound.

The input meter shows the processed level; the message below it checks the incoming signal for clipping or a very low level. If it clips, lower the gain on the interface. Software cannot repair distortion already captured by the pickup, remove all noise during notes, or replace the preamp a passive pickup may need.

Connection failures stay visible with instructions for browser permissions, missing devices, or a device another app is using. Run the app on localhost or HTTPS. On Windows, check microphone privacy permissions; if the device cannot open, close other audio apps and check its exclusive-mode setting. **Disconnect audio** releases the device.

## Split stems

The splitter pulls a mixed track apart into vocals and instrumental so you can play along with a part you like.

- Drop an FLAC, MP3, WAV, M4A, or OGG file, or browse for one. Files up to 100 MB and six minutes are accepted.
- Separation is HTDemucs (the four-stem model, with drums, bass, and other summed into the instrumental) running inside the page through ONNX Runtime Web. Nothing is uploaded.
- The first run downloads a 172 MB model once and keeps it in the browser cache, so later splits work offline. With WebGPU available the model runs on the graphics card; otherwise it falls back to the CPU in a worker.
- Each result card has its own play / seek transport and WAV and MP3 export buttons. Send the instrumental straight to Express Studio with one click, where the offset, tempo, recording, and MP3 export all work as usual.

## Visuals

The main scene uses the supplied Ætheria reference; the original Three.js string guide remains available in Studio tools.

- **Music annotation** — the melody runs along five 3D rails (A, D, G, C, plus an out-of-range lane). Each note is a round bead threaded onto its string rail, showing the finger number or the note name, with a glowing playhead marking the note sounding now. The beads sit at different depths and tilt with the pointer.
- **Particle field** — the reference’s Ætheria perspective geometry and cyan atmosphere adapted in `src/particle-field.js`, drawn with Canvas 2D so WebGL is not required. Score-clock animation renders only while visible, at up to 30 frames per second.

If WebGL is unavailable, the scenes fall back to flat 2D canvas drawings so the app stays usable.


## Implementation

Vanilla JavaScript, Vite, Three.js, Web Audio, Web MIDI, `@tonejs/midi`, `abcjs`, `@breezystack/lamejs`, `demucs-web`, and ONNX Runtime Web. The audio graph separates playback monitoring from recording: accompaniment and guide enter both buses; pickup enters the recording bus and optionally the headphone bus. Guide notes are scheduled against the audio clock with a short lookahead. MP3 encoding happens locally in yielding chunks.

Stem separation lives in `src/split.js`. It decodes the dropped file to 44.1 kHz, streams the model into Cache Storage while reading it, hands it to `demucs-web`, sums the four stems into vocals and instrumental, and draws each result on its own card. Exports are encoded in the page: a 16-bit PCM WAV writer and a 192 kbps MP3 encoder, both yielding to the main thread so the interface keeps responding. ONNX Runtime is loaded at run time from `public/ort` instead of being bundled, so the production build does not carry a second copy of its WebAssembly.

The Three.js scenes live in `src/scene.js`: each canvas is checked for WebGL support before a renderer is created, and a 2D canvas drawing is used when WebGL is missing.

The build deliberately uses JavaScript without native esbuild transforms or minification. This avoids an observed Windows `spawn EBUSY` failure on esbuild in this workspace. No dependency install scripts are required.
