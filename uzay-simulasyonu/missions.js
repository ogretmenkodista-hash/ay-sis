/* ========================================
   GÖREV MODÜLLERI - missions.js
   AYAP-1 (Sert İniş), AYAP-2 (Yumuşak İniş),
   Rover Keşif görevi mantıkları
   ======================================== */

// ==================== GÖREV ZAMANLAYICILARI ====================
let meteorSpawnTimer = 0;
let meteorSpawnInterval = 2.0;     // 3.5 -> 2.0 (Daha fazla aksiyon)
let infoCardInterval = 12;         // 12 saniyede bir bilgi kartı göster
let distanceReductionRate = 800;   // km/saniye mesafe azalma hızı

// Rover görevi özel zamanlayıcıları
let elementSpawnTimer = 0;
let roverInfoTimer = 0;

// ==================== BİLGİ KARTLARI VERİSİ ====================
/** AYAP-1 için uzay bilgileri */
const ayap1InfoCards = [
    { title: "🌍 Ay Hakkında", text: "Dünya'nın tek doğal uydusu olan Ay, Dünya'ya en yakın gök cismidir. Bu yüzden geceleri gökyüzündeki en büyük ve en parlak gök cismi Ay'dır. Ay ile Dünya arasındaki mesafe ortalama 384.400 km'dir. Bu da yaklaşık olarak ışığın bir saniyede aldığı yola eşittir." },
    { title: "🚀 Roket Yakıtı", text: "Roketler sıvı hidrojen ve oksijen yakıtı kullanır. Bir uzay mekiği 2 milyon litre yakıt taşır!" },
    { title: "☄️ Meteorlar", text: "Meteorlar saniyede 20-70 km hızla hareket eder. Dünya'ya günde 48 ton meteor tozu düşer!" },
    { title: "🌙 Ay Mesafesi", text: "Dünya-Ay mesafesi ortalama 384,400 km'dir. Işık bu mesafeyi 1.3 saniyede kat eder." },
    { title: "🛰️ Van Allen Kuşağı", text: "Dünya'nın manyetik alanı Van Allen radyasyon kuşaklarını oluşturur. Astronotlar bu bölgeyi hızla geçmelidir." },
    { title: "⭐ Yıldızlar Arası", text: "Uzayda ses dalgaları iletemez - uzay tamamen sessizdir! Titreşimler sadece madde ile hareket eder." },
    { title: "🌡️ Uzay Sıcaklığı", text: "Uzayda güneş gören taraf +120°C, gölge taraf -150°C olabilir. Roketlerin termal kalkanı şarttır." },
    { title: "🔭 Ay'ın Oluşumu", text: "Bilim insanları, Ay'ın 4.5 milyar yıl önce devasa bir çarpışmayla oluştuğuna inanır (Dev Çarpışma Teorisi)." }
];

/** AYAP-2 için yumuşak iniş bilgileri */
const ayap2InfoCards = [
    { title: "🛸 Yumuşak İniş", text: "Ay'a yumuşak iniş yapan ilk uzay aracı Luna 9'dur (1966). İniş hızı 6 m/s'nin altında olmalıdır." },
    { title: "🤖 Rover Taşımacılığı", text: "Rover'lar özel bölmelerde taşınır. İniş sırasında minimum titre-şim kritiktir." },
    { title: "🌙 Ay Yerçekimi", text: "Ay'ın yerçekimi Dünya'nın 1/6'sıdır (1.62 m/s²). Bu, yumuşak inişi kolaylaştırır ama hassasiyet gerektirir." },
    { title: "🔥 Retro Roketler", text: "Yumuşak iniş için retro roketler kullanılır - bunlar aracı yavaşlatan ters itki sağlar." },
    { title: "📡 İletişim Gecikmesi", text: "Dünya'dan Ay'a sinyal 1.3 saniyede ulaşır. Bu gecikme, gerçek zamanlı kontrolü zorlaştırır." },
    { title: "🌑 Ay'ın Karanlık Yüzü", text: "Ay'ın 'karanlık yüzü' aslında güneş ışığı alır! Sadece Dünya'dan hiç görünmez (gelgit kilidi)." }
];

/** Rover görevi element bilgi kartları */
const roverInfoCards = {
    'he3': { title: "💎 Helyum-3 (He³)", text: "Ay regolitinde bulunan He-3, gelecekte füzyon enerjisi için kullanılabilir. 1 ton He-3 ile ABD'nin 1 yıllık enerjisi üretilebilir!" },
    'titanium': { title: "⚙️ Titanyum (Ti)", text: "Ay'daki ilmenit mineralinde bol titanyum bulunur. Hafif ve son derece dayanıklı bir metaldir." },
    'iron': { title: "🔩 Demir (Fe)", text: "Ay yüzeyindeki bazalt kayalarda demir oksit bulunur. Yerinde madencilikle yapı malzemesi olarak kullanılabilir." },
    'water': { title: "🧊 Su Buzu (H₂O)", text: "Ay'ın kutup bölgelerindeki kraterlerde su buzu keşfedildi! Bu, kolonistler için hayati önem taşır." },
    'silicon': { title: "💠 Silisyum (Si)", text: "Ay regoliti %20 silisyum içerir. Güneş paneli ve elektronik bileşen üretiminde kullanılabilir." },
    'basalt': { title: "🪨 Bazalt", text: "Ay'ın \"deniz\" bölgeleri bazalt kayalarla kaplıdır. 3-4 milyar yıl önce lav akıntılarından oluşmuştur." }
};

// Hangi bilgi kartının gösterildiğini takip et
let shownInfoIndex = 0;

// ==================== AYAP-1: SERT İNİŞ GÖREVİ ====================
/** AYAP-1 görevini başlat */
function startAYAP1() {
    gameState.currentMission = 'ayap1';
    gameState.distance = 50000;
    gameState.maxDistance = 50000;
    gameState.score = 0;
    gameState.meteorsDestroyed = 0;
    gameState.missionStartTime = Date.now();

    // Roket oluştur (ekranın alt ortasında)
    rocket = new Rocket(canvas.width / 2, canvas.height - 120, false);
    rocket.health = 150;

    // Listeleri temizle
    bullets = [];
    meteors = [];
    particles = [];
    collectables = [];

    // Zamanlayıcıları sıfırla
    meteorSpawnTimer = 0;
    meteorSpawnInterval = 2.0;     // Daha sık meteor oluşumu
    infoCardTimer = 0;
    shownInfoIndex = 0;
    distanceReductionRate = 1200;   // Daha hızlı mesafe azalma (görev kısa sürer)

    // HUD göster
    document.getElementById('speed-display').style.display = 'flex';
    document.getElementById('life-display').style.display = 'none';

    // Görev başlığı
    document.getElementById('mission-title-hud').textContent = 'AYAP-1: AYA İNİŞ';

    // İlk bilgi kartını göster
    setTimeout(() => showInfoCard(ayap1InfoCards[0].title, ayap1InfoCards[0].text, '🚀'), 2000);
}

/** AYAP-1 kontrol güncelleme döngüsü (uzay görevi) */
function updateSpaceMission(dt) {
    if (!rocket) return;

    // ---- Roket Güncelle ----
    rocket.update(dt);
    rocket.draw();

    // ---- Mesafe Azalt (Boost Kontrolü) ----
    let isBoosting = (keys['Shift'] && gameState.score >= 500);
    gameState.distance -= distanceReductionRate * dt * (isBoosting ? 3 : 1);
    // Yıldızlara ve meteorlara da oyun motorunda ekstra hız etki edecek (görsel olarak hizlandirilmis hissedilecek)
    if (gameState.distance < 0) gameState.distance = 0;

    // ---- Mermileri Güncelle ----
    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].update(dt);
        bullets[i].draw();
        if (!bullets[i].alive) bullets.splice(i, 1);
    }

    // ---- Meteor Spawn ----
    meteorSpawnTimer += dt;
    if (meteorSpawnTimer >= meteorSpawnInterval) {
        meteorSpawnTimer = 0;
        // Zamanla daha sık meteor oluştur
        meteorSpawnInterval = Math.max(0.6, meteorSpawnInterval - 0.05);
        meteors.push(new Meteor());
    }

    // ---- Meteorları Güncelle ----
    for (let i = meteors.length - 1; i >= 0; i--) {
        meteors[i].update(dt);
        meteors[i].draw();

        // Ekrandan çıkan meteorları temizle
        if (!meteors[i].alive) {
            meteors.splice(i, 1);
            continue;
        }

        // Mermi-meteor çarpışması
        for (let j = bullets.length - 1; j >= 0; j--) {
            if (checkCollision(bullets[j].getBounds(), meteors[i].getBounds())) {
                let destroyed = meteors[i].hit();
                bullets[j].alive = false;
                bullets.splice(j, 1);

                if (destroyed) {
                    if (typeof audioManager !== 'undefined') audioManager.playExplosion();
                    // Patlama efekti
                    createExplosion(meteors[i].x, meteors[i].y, meteors[i].color, 20);
                    gameState.score += 100;
                    gameState.meteorsDestroyed++;
                    meteors.splice(i, 1);
                }
                break;
            }
        }

        // Roket-meteor çarpışması
        if (i < meteors.length && rocket && checkCollision(rocket.getBounds(), meteors[i].getBounds())) {
            rocket.hit(25);
            if (typeof audioManager !== 'undefined') audioManager.playExplosion();
            createExplosion(meteors[i].x, meteors[i].y, '#ff4400', 15);
            meteors[i].alive = false;
            meteors.splice(i, 1);
        }
    }

    // ---- Bilgi Kartları (Meteor Vurma Kilomeretaşları) ----
    if (gameState.currentMission === 'ayap1') {
        let targetKills = [5, 15, 30, 50, 75]; // AYAP-1 için belirlediğimiz kill hedefleri
        let targetIdx = Math.min(shownInfoIndex, targetKills.length - 1);
        if (shownInfoIndex < ayap1InfoCards.length && gameState.meteorsDestroyed >= targetKills[targetIdx]) {
            showInfoCard(ayap1InfoCards[shownInfoIndex].title, ayap1InfoCards[shownInfoIndex].text, '🎯');
            shownInfoIndex++;
        }
    } else {
        // Diğer görevler için hala zamana dayalı devam edebilir
        infoCardTimer += dt;
        if (infoCardTimer >= infoCardInterval && gameState.currentMission === 'rover') { // rover example
            infoCardTimer = 0;
            if (shownInfoIndex < ayap2InfoCards.length) {
                showInfoCard(ayap2InfoCards[shownInfoIndex].title, ayap2InfoCards[shownInfoIndex].text);
                shownInfoIndex++;
            }
        }
    }

    // ---- Görev Tamamlama Kontrolü (Görsel Finalizasyon için biraz bekle) ----
    if (gameState.distance <= 0) {
        // Mesafe dolduğunda direk bitirme, aya çarpma etkisini görmek için az saniye
        if (!gameState.missionCompleteTriggered) {
            gameState.missionCompleteTriggered = true;
            setTimeout(() => completeMission(), 2000); 
        }
    }

    // ---- Ölüm Kontrolü ----
    if (rocket.health <= 0) {
        gameOver();
        return;
    }
}

// ==================== AYAP-2: YUMUŞAK İNİŞ GÖREVİ (LUNAR LANDER) ====================
/** AYAP-2 görevini başlat */
function startAYAP2() {
    gameState.currentMission = 'ayap2';
    gameState.score = 0;
    gameState.missionStartTime = Date.now();

    // Lander aracı oluştur ekranın üst ortasında
    lander = new Lander(canvas.width / 2, 50);
    rocket = null; // Eski mekanik devre dışı

    bullets = [];
    meteors = [];
    particles = [];
    collectables = [];

    // Yeni iniş ortamını oluştur (game.js içinde eklendi)
    generateLunarTerrain();

    // Eski HUD barlarını gizle
    if(document.getElementById('speed-display')) document.getElementById('speed-display').style.display = 'none';
    if(document.getElementById('life-display')) document.getElementById('life-display').style.display = 'none';
    if(document.getElementById('distance-display')) document.getElementById('distance-display').style.display = 'none';

    // Lander HUD göster
    let landerHud = document.getElementById('lander-hud');
    if (landerHud) landerHud.style.display = 'flex';

    document.getElementById('mission-title-hud').textContent = 'AYAP-2: YUMUŞAK İNİŞ';

    setTimeout(() => showInfoCard("🛸 Ay'a İniş", "Yön tuşları ile aracı yavaşlat ve yatay hizala. Dikkatli in!", '🛬'), 2000);
}

function generateLunarTerrain() {
    lunarTerrain = [];
    let groundY = canvas.height - 100;
    
    // Platformu rastgele konuma koy
    let padWidth = 140;
    let padX = 100 + Math.random() * (canvas.width - 340);
    landingPad = { x: padX, y: groundY - 10, width: padWidth, height: 10 }; // Pad biraz yüksekte dursa iyi olur

    // Soldan sağa dağlık zemin segmentleri
    let segments = 30;
    for (let i = 0; i <= segments; i++) {
        let px = (canvas.width / segments) * i;
        let py;
        
        // Pad hizasına gelen bölge düz
        if (px >= padX - 30 && px <= padX + padWidth + 30) {
            py = groundY;
        } else {
            py = groundY - 40 + Math.random() * 80;
        }
        lunarTerrain.push({ x: px, y: py });
    }
}

function updateLandingMission(dt) {
    if (!lander) return;

    // Arka planı çiz
    drawLandingEnvironment();

    // Lander fizik güncelle
    lander.update(dt);
    lander.draw();

    // Holografik Uyarı Çizimleri (Mekansal HUD)
    if (lander.status === 'flying') {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = 'bold 16px Orbitron';
        let warningY = lander.y - 45;
        
        if (lander.vy > 3.0) {
            ctx.fillStyle = (Math.floor(Date.now() / 200) % 2 === 0) ? '#ff0000' : '#ffaa00';
            ctx.shadowColor = '#ff0000';
            ctx.shadowBlur = 10;
            ctx.fillText('! HIZ KRİTİK !', lander.x, warningY);
            warningY -= 20;
        }
        
        if (Math.abs(lander.angle) > 0.25) {
            ctx.fillStyle = (Math.floor(Date.now() / 200) % 2 === 0) ? '#ff0000' : '#ffaa00';
            ctx.shadowColor = '#ff0000';
            ctx.shadowBlur = 10;
            ctx.fillText('! AÇI TEHLİKELİ !', lander.x, warningY);
        }
        ctx.restore();
    }

    // Çarpışma ve İniş Kontrolü
    let bounds = lander.getBounds();
    
    // Lander, iniş platformu sınırları içinde mi? (x ekseni)
    let onPad = (lander.x > landingPad.x && lander.x < landingPad.x + landingPad.width);
    
    // Yere veya platforma değdi mi?
    if (bounds.y + bounds.height >= landingPad.y) {
        lander.y = landingPad.y - lander.height/2 + 5; // Yere tam oturt
        
        if (onPad) {
            // Başarı limitleri
            let maxSafeVy = 3.0; // max dikey hız
            let maxSafeVx = 2.0; // max yatay hız
            let maxSafeAngle = 0.25; // radyan (yaklaşık 14 derece)
            
            if (Math.abs(lander.vx) <= maxSafeVx && lander.vy <= maxSafeVy && Math.abs(lander.angle) <= maxSafeAngle) {
                // BAŞARILI İNİŞ
                lander.vy = 0;
                lander.vx = 0;
                lander.angle = 0;
                lander.status = 'landed';
                gameState.score += 500 + Math.floor(lander.fuel); // Kalan yakıt skora eklenir
                
                setTimeout(() => completeMission(), 1500);
                return;
            } else {
                // ÇAKILDI
                lander.status = 'crashed';
                createExplosion(lander.x, lander.y, '#ff4400', 40);
                
                let reason = "ÇAKILDINIZ!";
                if (lander.vy > maxSafeVy) reason = "Çok hızlı indiniz! (Dikey hız limitten yüksekti)";
                else if (Math.abs(lander.vx) > maxSafeVx) reason = "Yatay hızınız çok fazlaydı!";
                else if (Math.abs(lander.angle) > maxSafeAngle) reason = "Roketi çok yamuk indirdiniz!";
                
                setTimeout(() => gameOverReason(reason), 1000); // Patlamayı görsün diye az bekle
                return;
            }
        } else {
            // PLATFORM DIŞI ÇAKILMA
            lander.status = 'crashed';
            createExplosion(lander.x, lander.y, '#ff0000', 50);
            setTimeout(() => gameOverReason("Kayalıklara çakıldınız! İniş platformunu ortalamalısınız."), 1000);
            return;
        }
    }
}

function gameOverReason(reason) {
    gameState.screen = 'gameover';
    document.getElementById('gameover-score').textContent = reason + ` (Skor: ${gameState.score})`;
    showScreen('gameover-screen');
}

// ==================== ROVER GÖREVİ ====================
/** Rover görevini başlat */
function startRoverMission() {
    gameState.currentMission = 'rover';
    gameState.distance = 0; // Zaten Ay'da
    gameState.score = 0;
    gameState.elementsCollected = 0;
    gameState.missionStartTime = Date.now();

    // Rover oluştur
    rover = new Rover(canvas.width / 4, canvas.height - 120);
    rocket = null;

    bullets = [];
    meteors = [];
    particles = [];
    collectables = [];

    // Elementleri rastgele dağıt
    const elementTypes = ['he3', 'titanium', 'iron', 'water', 'silicon', 'basalt'];
    const groundY = canvas.height - 80;
    for (let i = 0; i < elementTypes.length; i++) {
        // Elementlerin ekranın orta kısımlarında ve ulaşılamaz olmayan yerlerde oluşması
        let x = 150 + (i * (canvas.width - 300) / (elementTypes.length - 1));
        let y = groundY - 40 - Math.random() * 80;
        collectables.push(new Collectable(x, y, elementTypes[i]));
    }

    roverInfoTimer = 0;

    // HUD ayarla
    document.getElementById('speed-display').style.display = 'none';
    document.getElementById('life-display').style.display = 'none';
    document.getElementById('distance-display').style.display = 'none';

    document.getElementById('mission-title-hud').textContent = 'ROVER: AY KEŞFİ';

    setTimeout(() => showInfoCard('🤖 Rover Görevi', 'Ok tuşları ile hareket et, elementleri topla! Her element yeni bilgi kartı kazandırır.'), 1500);
}

/** Rover görev güncelleme döngüsü */
function updateRoverMission(dt) {
    if (!rover) return;

    // Ay yüzeyini çiz
    drawMoonSurface();

    // Büyük Ay arka planda
    drawMoonBackground();

    // Rover güncelle
    rover.update(dt);
    rover.draw();

    // Toplanabilir elementleri güncelle
    for (let i = collectables.length - 1; i >= 0; i--) {
        collectables[i].update(dt);
        collectables[i].draw();

        // Rover ile çarpışma kontrolü
        if (checkCollision(rover.getBounds(), collectables[i].getBounds())) {
            let elem = collectables[i];
            // Toplama efekti
            createExplosion(elem.x, elem.y, elem.data.color, 12);
            gameState.score += 200;
            gameState.elementsCollected++;
            rover.collectedElements.push(elem.type);

            // Element bilgi kartı göster
            let info = roverInfoCards[elem.type];
            showInfoCard(info.title, info.text, elem.data.emoji);

            collectables.splice(i, 1);
        }
    }

    // Toplanan elementleri göster (HUD sağ alt)
    drawCollectedElements();

    // Tüm elementler toplandı mı?
    if (collectables.length === 0 && rover.collectedElements.length >= 6) {
        setTimeout(() => completeMission(), 2000);
    }
}

/** Ay arka planını çiz (rover görevi için büyük Ay) */
function drawMoonBackground() {
    // Dünya (uzakta, küçük)
    ctx.beginPath();
    ctx.arc(canvas.width - 100, 80, 35, 0, Math.PI * 2);
    let earthGrad = ctx.createRadialGradient(canvas.width - 105, 75, 5, canvas.width - 100, 80, 35);
    earthGrad.addColorStop(0, '#4488ff');
    earthGrad.addColorStop(1, '#002266');
    ctx.fillStyle = earthGrad;
    ctx.fill();

    // Atmosfer
    ctx.beginPath();
    ctx.arc(canvas.width - 100, 80, 38, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(100, 180, 255, 0.3)';
    ctx.lineWidth = 3;
    ctx.stroke();
}

/** Toplanan elementleri ekranda göster */
function drawCollectedElements() {
    if (!rover) return;
    let startX = canvas.width - 200;
    let startY = canvas.height - 40;

    ctx.font = '600 10px Orbitron';
    ctx.fillStyle = '#00f0ff';
    ctx.textAlign = 'left';
    ctx.fillText('TOPLANAN', startX, startY - 10);

    const allElements = ['he3', 'titanium', 'iron', 'water', 'silicon', 'basalt'];
    allElements.forEach((el, i) => {
        let x = startX + i * 28;
        let collected = rover.collectedElements.includes(el);
        let data = new Collectable(0, 0, el).data;

        ctx.beginPath();
        ctx.arc(x + 10, startY + 8, 10, 0, Math.PI * 2);
        ctx.fillStyle = collected ? data.color : 'rgba(255,255,255,0.1)';
        ctx.globalAlpha = collected ? 0.8 : 0.3;
        ctx.fill();
        ctx.globalAlpha = 1;

        if (collected) {
            ctx.font = '600 7px Orbitron';
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.fillText(data.symbol, x + 10, startY + 10);
        }
    });
}

// ==================== GÖREV TAMAMLAMA ====================
/** Görevi başarıyla tamamla */
function completeMission() {
    gameState.screen = 'certificate';
    let elapsed = Date.now() - gameState.missionStartTime;
    let minutes = Math.floor(elapsed / 60000);
    let seconds = Math.floor((elapsed % 60000) / 1000);

    // Sertifika bilgilerini doldur
    let missionNames = {
        'ayap1': 'AYAP-1: Aya İniş Görevi',
        'ayap2': 'AYAP-2: Yumuşak İniş Görevi',
        'rover': 'Rover: Ay Yüzeyi Keşfi'
    };

    document.getElementById('cert-mission-name').textContent = missionNames[gameState.currentMission] || 'Uzay Görevi';
    document.getElementById('cert-player-name').textContent = `${gameState.playerName} ${gameState.playerSurname}`;
    document.getElementById('report-time').textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    document.getElementById('report-meteors').textContent = gameState.meteorsDestroyed;
    document.getElementById('report-score').textContent = gameState.score;
    document.getElementById('report-elements').textContent = gameState.elementsCollected;

    // Tarih
    let today = new Date();
    let months = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
        'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    document.getElementById('cert-date').textContent = `${today.getDate()} ${months[today.getMonth()]} ${today.getFullYear()}`;

    // Tamamlanan görevleri kaydet
    if (!gameState.completedMissions.includes(gameState.currentMission)) {
        gameState.completedMissions.push(gameState.currentMission);
    }

    // Ekranları değiştir
    showScreen('certificate-screen');
}

/** Oyun bitti (başarısız) */
function gameOver() {
    gameState.screen = 'gameover';
    document.getElementById('gameover-score').textContent = `Skor: ${gameState.score}`;
    showScreen('gameover-screen');
}

/** Sonraki göreve geç */
function nextMission() {
    if (gameState.currentMission === 'ayap1') {
        // AYAP-2'yi aç
        showScreen('game-screen');
        gameState.screen = 'playing';
        startAYAP2();
    } else if (gameState.currentMission === 'ayap2') {
        // Rover görevini aç
        showScreen('game-screen');
        gameState.screen = 'playing';
        startRoverMission();
    } else {
        // Tüm görevler tamamlandı, menüye dön
        quitToMenu();
    }
}

/** Görevi tekrar dene */
function retryMission() {
    showScreen('game-screen');
    gameState.screen = 'playing';
    if (gameState.currentMission === 'ayap1') startAYAP1();
    else if (gameState.currentMission === 'ayap2') startAYAP2();
    else startRoverMission();
}
