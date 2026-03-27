// audio.js - Web Audio API kullanarak dış kaynak (mp3 vb.) olmadan ses sentezleyici motor
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

const audioManager = {
    muted: false,

    init: function () {
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    },

    toggleMute: function () {
        this.muted = !this.muted;
        return this.muted;
    },

    playShoot: function () {
        if (this.muted) return;
        this.init();
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.02, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    },

    playExplosion: function () {
        if (this.muted) return;
        this.init();
        let bufferSize = audioCtx.sampleRate * 0.5;
        let buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        let data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        let noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        let gain = audioCtx.createGain();

        let filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, audioCtx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.5);

        gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        noise.start();
    },

    playHit: function () {
        if (this.muted) return;
        this.init();
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
    },

    playClick: function () {
        if (this.muted) return;
        this.init();
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.05);
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
    },

    musicOsc: null,
    musicGain: null,
    musicInterval: null,
    isPlayingMusic: false,
    
    playMusic: function () {
        if (this.muted) return;
        this.init();
        if (this.isPlayingMusic) return;
        this.isPlayingMusic = true;

        // Arka plan ambiyans sesi (Drone)
        this.musicOsc = audioCtx.createOscillator();
        this.musicGain = audioCtx.createGain();
        this.musicOsc.type = 'sine';
        this.musicOsc.frequency.value = 110; // A2
        this.musicGain.gain.setValueAtTime(0.001, audioCtx.currentTime);
        this.musicGain.gain.linearRampToValueAtTime(0.02, audioCtx.currentTime + 2); // Fade in
        this.musicOsc.connect(this.musicGain);
        this.musicGain.connect(audioCtx.destination);
        this.musicOsc.start();

        // Synth Arpeggio Melodisi
        const notes = [220.00, 261.63, 329.63, 440.00, 329.63, 261.63]; // A minör
        let noteIndex = 0;
        let noteLength = 0.2; // Nota süresi (saniye)

        this.musicInterval = setInterval(() => {
            if (this.muted || !this.isPlayingMusic) return;
            // Ekranda sekme kapalı dönerse zamanlamayı güvene almak için
            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }

            let osc = audioCtx.createOscillator();
            let gain = audioCtx.createGain();
            
            // Retro kare dalga (8-bit tarzı)
            osc.type = 'square';
            osc.frequency.setValueAtTime(notes[noteIndex], audioCtx.currentTime);
            
            //Envelope (Ses zarfı)
            gain.gain.setValueAtTime(0, audioCtx.currentTime);
            gain.gain.linearRampToValueAtTime(0.03, audioCtx.currentTime + 0.05); // Attack
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + noteLength); // Decay
            
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            
            osc.start(audioCtx.currentTime);
            osc.stop(audioCtx.currentTime + noteLength);
            
            noteIndex = (noteIndex + 1) % notes.length;
        }, 300); // 300ms'de bir nota çal (bpm ayarı)
    },

    stopMusic: function () {
        this.isPlayingMusic = false;
        
        if (this.musicInterval) {
            clearInterval(this.musicInterval);
            this.musicInterval = null;
        }

        if (this.musicOsc) {
            this.musicGain.gain.cancelScheduledValues(audioCtx.currentTime);
            this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, audioCtx.currentTime);
            this.musicGain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1);
            this.musicOsc.stop(audioCtx.currentTime + 1);
            this.musicOsc = null;
        }
    }
};

// UI Tıklama ve başlatma etkileşimi için dinleyici
document.addEventListener('click', () => {
    audioManager.init();
}, { once: true });

function toggleGameMute() {
    let isMuted = audioManager.toggleMute();
    let btn = document.getElementById('mute-btn');
    if (btn) btn.innerText = isMuted ? '🔇' : '🔊';

    if (isMuted) {
        audioManager.stopMusic();
    } else {
        if (typeof gameState !== 'undefined' && gameState.screen !== 'name') {
            audioManager.playMusic();
        }
    }
}
