/* ========================================
   UI SİSTEMİ - ui.js
   HUD güncelleme, bilgi kartları,
   ekran yönetimi, sertifika sistemi
   ======================================== */

// ==================== EKRAN YÖNETİMİ ====================
/** Belirtilen ekranı göster, diğerlerini gizle */
function showScreen(screenId) {
    if (typeof audioManager !== 'undefined') audioManager.playClick();
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
    gameState.screen = screenId;

    if (screenId === 'game-screen') {
        if (typeof audioManager !== 'undefined') audioManager.playMusic();
    } else if (screenId === 'name-screen' || screenId === 'mission-select') {
        if (typeof audioManager !== 'undefined') audioManager.stopMusic();
    }


    // Mesafe göstergesini görev tipine göre ayarla
    if (screenId === 'game-screen') {
        let isSpaceMission = (gameState.currentMission === 'ayap1');
        document.getElementById('distance-display').style.display = isSpaceMission ? 'flex' : 'none';

        // Görev bazlı HUD görünürlüğü
        if (gameState.currentMission === 'ayap1') {
            document.getElementById('speed-display').style.display = 'flex';
            document.getElementById('life-display').style.display = 'none';
            if (document.getElementById('lander-hud')) document.getElementById('lander-hud').style.display = 'none';
        } else if (gameState.currentMission === 'ayap2') {
            document.getElementById('speed-display').style.display = 'none';
            document.getElementById('life-display').style.display = 'none';
            if (document.getElementById('lander-hud')) document.getElementById('lander-hud').style.display = 'flex';
        } else {
            document.getElementById('speed-display').style.display = 'none';
            document.getElementById('life-display').style.display = 'none';
            if (document.getElementById('lander-hud')) document.getElementById('lander-hud').style.display = 'none';
        }
    }
}

// ==================== OYUN BAŞLATMA ====================
/** İsim girişinden oyunu başlat */
function startGame() {
    let nameInput = document.getElementById('player-name');
    let fullName = nameInput.value.trim();

    // İsim doğrulama
    if (fullName.length < 2) {
        nameInput.style.borderColor = '#ff4444';
        nameInput.style.boxShadow = '0 0 15px rgba(255, 68, 68, 0.5)';
        nameInput.placeholder = 'En az 2 karakter girin!';
        setTimeout(() => {
            nameInput.style.borderColor = 'rgba(0, 240, 255, 0.3)';
            nameInput.style.boxShadow = 'none';
            nameInput.placeholder = 'Adınızı ve soyadınızı girin...';
        }, 2000);
        return;
    }

    let nameParts = fullName.split(' ');
    let name = nameParts[0];
    let surname = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';

    gameState.playerName = name;
    gameState.playerSurname = surname;

    // Hoşgeldin mesajını güncelle
    document.getElementById('welcome-text').textContent = `Hoş geldin, Astronot ${fullName}! 🚀`;

    // Görev kartları durumunu güncelle
    updateMissionCards();

    // Menü ekranına geç
    showScreen('mission-select');
    gameState.screen = 'menu';
}

// Enter tuşuyla da başlatılabilsin
[document.getElementById('player-name'), document.getElementById('player-surname')].forEach(input => {
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') startGame();
    });
});

// ==================== GÖREV SEÇİMİ ====================
/** Görev kartlarının durumunu güncelle (tüm görevler açık) */
function updateMissionCards() {
    // Tüm kartları aç
    ['ayap1', 'ayap2', 'rover'].forEach(id => {
        let card = document.getElementById('card-' + id);
        let status = document.getElementById('status-' + id);
        card.classList.remove('locked');

        if (gameState.completedMissions.includes(id)) {
            card.classList.add('completed');
            status.textContent = '✅ Tamamlandı';
            status.style.background = 'rgba(57, 255, 20, 0.15)';
            status.style.color = '#39ff14';
        } else {
            status.textContent = 'Hazır';
            status.style.background = 'rgba(57, 255, 20, 0.15)';
            status.style.color = '#39ff14';
        }
    });
}

/** Görev seç ve başlat */
function selectMission(missionId) {
    // Oyun ekranına geç
    showScreen('game-screen');
    gameState.screen = 'playing';

    // Canvas boyutunu ayarla
    resizeCanvas();

    // Görevi başlat
    if (missionId === 'ayap1') startAYAP1();
    else if (missionId === 'ayap2') startAYAP2();
    else if (missionId === 'rover') startRoverMission();
}

/** Kilitli görev uyarısı göster */
function showLockedNotification(message) {
    // Geçici bildirim oluştur
    let notif = document.createElement('div');
    notif.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(255, 102, 0, 0.9);
        color: #fff;
        padding: 15px 30px;
        border-radius: 12px;
        font-family: 'Orbitron', monospace;
        font-size: 0.8rem;
        letter-spacing: 1px;
        z-index: 100;
        animation: slideDown 0.3s ease-out;
        box-shadow: 0 0 20px rgba(255, 102, 0, 0.5);
    `;
    notif.textContent = message;

    // Animasyon
    let style = document.createElement('style');
    style.textContent = `@keyframes slideDown { from { opacity: 0; transform: translateX(-50%) translateY(-20px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }`;
    document.head.appendChild(style);

    document.body.appendChild(notif);
    setTimeout(() => {
        notif.style.opacity = '0';
        notif.style.transition = 'opacity 0.3s';
        setTimeout(() => { notif.remove(); style.remove(); }, 300);
    }, 2500);
}

// ==================== ANA MENÜYE DÖN ====================
/** Ana menüye geri dön */
function quitToMenu() {
    gameState.screen = 'menu';
    gameState.paused = false;
    document.getElementById('pause-menu').classList.add('hidden');

    // Görev kartlarını güncelle
    updateMissionCards();

    showScreen('mission-select');
}

// ==================== HUD GÜNCELLEME ====================
/** Her karede HUD öğelerini güncelle */
function updateHUD() {
    // ---- Dünya-Ay Mesafesi ----
    if (gameState.currentMission !== 'rover') {
        let distPercent = (gameState.distance / gameState.maxDistance) * 100;
        document.getElementById('distance-bar').style.width = `${100 - distPercent}%`;
        document.getElementById('distance-value').textContent =
            `${Math.floor(gameState.distance).toLocaleString('tr-TR')} km`;
    }

    // ---- Hız Barı (AYAP-1) ----
    if ((gameState.currentMission === 'ayap1' || gameState.currentMission === 'ayap2') && rocket) {
        let speed = Math.sqrt(rocket.vx * rocket.vx + rocket.vy * rocket.vy);
        // moveSpeed baz alınarak yüzde hesapla (maxSpeed yoksa)
        let speedPercent = Math.min(100, (speed / rocket.moveSpeed) * 100);
        document.getElementById('speed-bar').style.height = `${speedPercent}%`;
        document.getElementById('speed-value').textContent = `${(speed * 100).toFixed(0)} km/s`;
    }

    // ---- Yaşam / Hız Barı (Eski AYAP-2 İptal) ----
    // Artık Lander HUD kullanıyoruz.

    // ---- Lander HUD (AYAP-2) ----
    if (gameState.currentMission === 'ayap2' && typeof lander !== 'undefined' && lander) {
        // Yakıt
        let fuelPercent = (lander.fuel / lander.maxFuel) * 100;
        let fuelBar = document.getElementById('fuel-bar');
        if(fuelBar) {
            fuelBar.style.width = `${Math.max(0, fuelPercent)}%`;
            fuelBar.style.backgroundPosition = (100 - fuelPercent) + '% center';
            if (fuelPercent < 20) {
                fuelBar.style.boxShadow = '0 0 15px #ff0000';
            } else {
                fuelBar.style.boxShadow = '0 0 10px #39ff14';
            }
        }

        // İrtifa (Zeminden yükseklik)
        if(typeof landingPad !== 'undefined') {
            let altitude = Math.max(0, landingPad.y - (lander.y + lander.height/2));
            document.getElementById('lander-alt').textContent = Math.floor(altitude) + 'm';
        }

        // Dikey / Yatay Hız
        let vSpeed = lander.vy.toFixed(1);
        let hSpeed = lander.vx.toFixed(1);
        
        let vyEl = document.getElementById('lander-vy');
        if(vyEl) {
            vyEl.textContent = vSpeed;
            if (lander.vy > 3.0) {
                vyEl.style.color = '#ff4444';
                vyEl.style.textShadow = '0 0 10px #ff0000';
            } else {
                vyEl.style.color = '#fff';
                vyEl.style.textShadow = '0 0 5px rgba(255,255,255,0.5)';
            }
        }

        let vxEl = document.getElementById('lander-vx');
        if(vxEl) {
            vxEl.textContent = hSpeed;
            if (Math.abs(lander.vx) > 2.0) {
                vxEl.style.color = '#ff4444';
                vxEl.style.textShadow = '0 0 10px #ff0000';
            } else {
                vxEl.style.color = '#fff';
                vxEl.style.textShadow = '0 0 5px rgba(255,255,255,0.5)';
            }
        }

        // Açı
        let angleDeg = (lander.angle * 180 / Math.PI).toFixed(1);
        let angleEl = document.getElementById('lander-angle');
        if(angleEl) {
            angleEl.textContent = angleDeg + '°';
            if (Math.abs(lander.angle) > 0.25) {
                angleEl.style.color = '#ff4444';
                angleEl.style.textShadow = '0 0 10px #ff0000';
            } else {
                angleEl.style.color = '#fff';
                angleEl.style.textShadow = '0 0 5px rgba(255,255,255,0.5)';
            }
        }
    }

    // ---- Skor ----
    document.getElementById('score-value').textContent = gameState.score;

    // ---- Patlattılan Meteorlar ----
    document.getElementById('meteors-value').textContent = gameState.meteorsDestroyed;
}

// ==================== BİLGİ KARTI SİSTEMİ ====================
let infoCardTimeout = null;

/** Bilgi kartı göster */
function showInfoCard(title, text, icon = '🔭') {
    let card = document.getElementById('info-card');
    let cardTitle = document.getElementById('info-card-title');
    let cardText = document.getElementById('info-card-text');
    let cardIcon = card.querySelector('.info-card-icon');

    cardTitle.textContent = title;
    cardText.textContent = text;
    if (cardIcon) cardIcon.textContent = icon;

    // Göster
    card.classList.remove('hidden');
    card.classList.add('visible');

    // Önceki zamanlayıcıyı iptal et
    if (infoCardTimeout) clearTimeout(infoCardTimeout);

    // 5 saniye sonra gizle
    infoCardTimeout = setTimeout(() => {
        hideInfoCard();
    }, 5000);
}

/** Bilgi kartını gizle */
function hideInfoCard() {
    let card = document.getElementById('info-card');
    card.classList.remove('visible');
    setTimeout(() => {
        card.classList.add('hidden');
    }, 500);
}

// ==================== UYARLAMALI ZORLUK ====================
/** Zaman geçtikçe zorluğu artır (her görevde kullanılır) */
function adjustDifficulty(elapsed) {
    // Her 30 saniyede zorluk artışı
    let difficultyLevel = Math.floor(elapsed / 30000);

    // Meteor hızı artışı
    if (meteors.length > 0) {
        meteors.forEach(m => {
            m.vy = Math.min(m.vy + difficultyLevel * 0.001, 6);
        });
    }

    // Meteor oluşturma sıklığı artışı
    meteorSpawnInterval = Math.max(0.4, 1.8 - difficultyLevel * 0.4);
}
