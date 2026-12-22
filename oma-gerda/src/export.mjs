const E = (await import(`./episodes/${process.argv[2]}.js`)).default;
console.log(JSON.stringify({ music: E.music, voice: E.voice, beats: E.beats.map(b => ({ who: b.who, tag: b.tag, say: b.say, gap: b.gap, tail: b.tail, poll: b.poll, shots: b.shots.map(s => ({ sfx: s.sfx, mute: s.mute })) })) }));
