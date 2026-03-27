/* ========================================
   OYUN MOTORU - game.js
   Canvas render loop, fizik, çarpışma algılama,
   parçacık sistemi, arka plan yıldızları
   ======================================== */

// ==================== GLOBAL DEĞİŞKENLER ====================
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Oyun durumu
let gameState = {
    screen: 'name',           // name, menu, playing, paused, certificate, gameover
    currentMission: null,     // 'ayap1', 'ayap2', 'rover'
    playerName: '',
    playerSurname: '',
    score: 0,
    meteorsDestroyed: 0,
    elementsCollected: 0,
    missionStartTime: 0,
    distance: 384400,         // Dünya-Ay mesafesi (km)
    maxDistance: 384400,
    completedMissions: [],    // Tamamlanan görevler
    paused: false
};

// Tuş durumları
let keys = {};

// Zamanlama
let lastTime = 0;
let deltaTime = 0;

// Nesneler
let rocket = null;
let bullets = [];
let meteors = [];
let particles = [];
let floatingTexts = [];
let stars = [];
let collectables = [];
let rover = null;
let lander = null;

// AYAP-2 Çevre değişkenleri
let landingPad = { x: 0, y: 0, width: 120, height: 20 };
let lunarTerrain = [];

// ==================== CANVAS BOYUTLANDIRMA ====================
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (stars.length === 0 || gameState.screen === 'playing') {
        generateStars();
    }
}
window.addEventListener('resize', resizeCanvas);

// ==================== YILDIZ ARKA PLANI ====================
function generateStars() {
    stars = [];
    for (let i = 0; i < 300; i++) {
        stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 2.5 + 0.5,
            speed: Math.random() * 0.5 + 0.1,
            brightness: Math.random() * 0.5 + 0.5,
            twinkleSpeed: Math.random() * 0.02 + 0.005,
            twinklePhase: Math.random() * Math.PI * 2
        });
    }
}

function updateAndDrawStars() {
    for (let star of stars) {
        if (gameState.screen === 'playing' && gameState.currentMission !== 'rover') {
            star.y += star.speed * deltaTime * 30;
            if (star.y > canvas.height) {
                star.y = 0;
                star.x = Math.random() * canvas.width;
            }
        }
        star.twinklePhase += star.twinkleSpeed;
        let alpha = star.brightness * (0.6 + 0.4 * Math.sin(star.twinklePhase));
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(200, 220, 255, ${alpha})`;
        ctx.fill();
    }
}

// ==================== ROKET SINIFI ====================
// Modern süzülme (inertia) mekaniği
class Rocket {
    constructor(x, y, hasRover = false) {
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 70;
        this.vx = 0;
        this.vy = 0;
        this.acceleration = 1500;       // px/s^2
        this.friction = 0.92;           // Yavaşlama/Sürtünme
        this.maxSpeed = 600;            // Maksimum süzülüş hızı
        this.hasRover = hasRover;
        this.health = 150;
        this.invincible = false;
        this.invincibleTimer = 0;
        this.fireRate = 180;            // ms 
        this.lastFire = 0;
        this.thrusterParticleTimer = 0;
        this.angle = 0;
    }

    update(dt) {
        let ax = 0;
        let ay = 0;
        
        if (keys['ArrowLeft'] || keys['a']) ax = -this.acceleration;
        if (keys['ArrowRight'] || keys['d']) ax = this.acceleration;
        if (keys['ArrowUp'] || keys['w']) ay = -this.acceleration;
        if (keys['ArrowDown'] || keys['s']) ay = this.acceleration;

        // Çapraz normalleştirme
        if (ax !== 0 && ay !== 0) {
            ax *= 0.707;
            ay *= 0.707;
        }

        // İvme uygula
        this.vx += ax * dt;
        this.vy += ay * dt;

        // Hız limitleri
        if(this.vx > this.maxSpeed) this.vx = this.maxSpeed;
        if(this.vx < -this.maxSpeed) this.vx = -this.maxSpeed;
        if(this.vy > this.maxSpeed) this.vy = this.maxSpeed;
        if(this.vy < -this.maxSpeed) this.vy = -this.maxSpeed;

        // Sürtünme
        this.vx *= this.friction;
        this.vy *= this.friction;

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Ekran sınırları
        if (this.x < this.width / 2) this.x = this.width / 2;
        if (this.x > canvas.width - this.width / 2) this.x = canvas.width - this.width / 2;
        if (this.y < this.height / 2) this.y = this.height / 2;
        if (this.y > canvas.height - this.height / 2) this.y = canvas.height - this.height / 2;

        this.angle = this.vx * 0.04;

        // Dokunulmazlık
        if (this.invincible) {
            this.invincibleTimer -= dt * 1000;
            if (this.invincibleTimer <= 0) this.invincible = false;
        }

        // Motor alevi
        this.thrusterParticleTimer += dt;
        if (this.thrusterParticleTimer > 0.03) {
            this.thrusterParticleTimer = 0;
            this.emitThruster();
        }
    }

    emitThruster() {
        for (let i = 0; i < 2; i++) {
            particles.push({
                x: this.x + (Math.random() - 0.5) * 12,
                y: this.y + this.height / 2 + Math.random() * 5,
                vx: (Math.random() - 0.5) * 2,
                vy: Math.random() * 3 + 1,
                life: 0.4 + Math.random() * 0.3,
                maxLife: 0.4 + Math.random() * 0.3,
                size: Math.random() * 5 + 3,
                color: Math.random() > 0.5 ? '#ff6600' : '#ffcc00',
                type: 'thruster'
            });
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        if (this.invincible && Math.floor(Date.now() / 100) % 2 === 0) {
            ctx.globalAlpha = 0.4;
        }

        // Gövde
        ctx.beginPath();
        ctx.moveTo(0, -this.height / 2);
        ctx.lineTo(-this.width / 2, this.height / 4);
        ctx.lineTo(-this.width / 2, this.height / 2);
        ctx.lineTo(this.width / 2, this.height / 2);
        ctx.lineTo(this.width / 2, this.height / 4);
        ctx.closePath();

        let grad = ctx.createLinearGradient(0, -this.height / 2, 0, this.height / 2);
        grad.addColorStop(0, '#00f0ff');
        grad.addColorStop(0.4, '#0088cc');
        grad.addColorStop(1, '#004466');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 15;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Pencere
        ctx.beginPath();
        ctx.arc(0, -this.height / 6, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#ccffff';
        ctx.fill();
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Kanatlar
        ctx.beginPath();
        ctx.moveTo(-this.width / 2, this.height / 3);
        ctx.lineTo(-this.width / 2 - 12, this.height / 2 + 8);
        ctx.lineTo(-this.width / 2, this.height / 2);
        ctx.closePath();
        ctx.fillStyle = '#ff00ff';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(this.width / 2, this.height / 3);
        ctx.lineTo(this.width / 2 + 12, this.height / 2 + 8);
        ctx.lineTo(this.width / 2, this.height / 2);
        ctx.closePath();
        ctx.fillStyle = '#ff00ff';
        ctx.fill();

        // Rover taşıma (AYAP-2)
        if (this.hasRover) {
            ctx.fillStyle = '#39ff14';
            ctx.fillRect(-12, this.height / 2, 24, 10);
            ctx.strokeStyle = '#39ff14';
            ctx.strokeRect(-12, this.height / 2, 24, 10);
            ctx.beginPath();
            ctx.arc(-8, this.height / 2 + 12, 4, 0, Math.PI * 2);
            ctx.arc(8, this.height / 2 + 12, 4, 0, Math.PI * 2);
            ctx.fillStyle = '#888';
            ctx.fill();
        }

        ctx.restore();
    }

    /** Güçlü lazer ateşi */
    fire() {
        let now = Date.now();
        if (now - this.lastFire < this.fireRate) return;
        this.lastFire = now;

        bullets.push(new Bullet(this.x, this.y - this.height / 2));
        if (typeof audioManager !== 'undefined') audioManager.playShoot();

        // Ateş parçacıkları
        for (let i = 0; i < 6; i++) {
            particles.push({
                x: this.x + (Math.random() - 0.5) * 10,
                y: this.y - this.height / 2,
                vx: (Math.random() - 0.5) * 2,
                vy: -Math.random() * 4 - 2,
                life: 0.2,
                maxLife: 0.2,
                size: Math.random() * 3 + 2,
                color: '#39ff14',
                type: 'muzzle'
            });
        }
    }

    hit(damage = 15) {
        if (this.invincible) return;
        this.health -= damage;
        this.invincible = true;
        this.invincibleTimer = 2000;
        
        // Ekrandaki süzülen hasar metni
        if (typeof FloatingText !== 'undefined') {
            floatingTexts.push(new FloatingText(`-${damage} HP`, this.x, this.y - 40, "#ff4444", 24));
        }
        if (typeof audioManager !== 'undefined') audioManager.playHit();

        for (let i = 0; i < 15; i++) {
            particles.push({
                x: this.x, y: this.y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                life: 0.5, maxLife: 0.5,
                size: Math.random() * 4 + 2,
                color: '#ff4400', type: 'damage'
            });
        }
    }

    getBounds() {
        return {
            x: this.x - this.width / 2 + 5,
            y: this.y - this.height / 2 + 5,
            width: this.width - 10,
            height: this.height - 10
        };
    }
}

// ==================== LANDER SINIFI (AYAP-2 LUNAR LANDER) ====================
class Lander {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 40;
        this.vx = 0;           // Çevresel/yatay hız
        this.vy = 0;           // Dikey hız
        this.angle = 0;        // Radyan cinsinden açı
        this.thrustPower = 8;  // İtki gücü ivmesi
        this.gravity = 1.62;   // Ay yerçekimi ivmesi
        this.rotationSpeed = 2.0; // Dönüş hızı (radyan/sn)
        this.maxFuel = 1000;
        this.fuel = 1000;
        this.status = 'flying'; // flying, landed, crashed
        this.thrusterParticleTimer = 0;
    }

    update(dt) {
        if (this.status !== 'flying') return;

        // Sürekli yerçekimi
        this.vy += this.gravity * 20 * dt; 

        // Rotasyon Kontrolü
        if (keys['ArrowLeft'] || keys['a']) {
            this.angle -= this.rotationSpeed * dt;
        }
        if (keys['ArrowRight'] || keys['d']) {
            this.angle += this.rotationSpeed * dt;
        }

        // Ana Motor (İtki) Kontrolü
        if ((keys['ArrowUp'] || keys['w']) && this.fuel > 0) {
            this.fuel -= 150 * dt; // Yakıt tüketimi
            if (this.fuel < 0) this.fuel = 0;

            // İtkiyi açıya göre x ve y vektörlerine böl
            let thrustX = Math.sin(this.angle) * this.thrustPower * 40 * dt;
            let thrustY = Math.cos(this.angle) * this.thrustPower * 40 * dt;
            
            this.vx += thrustX;
            this.vy -= thrustY; // y azalınca yukarı çıkar

            // Motor alevi partikülleri
            this.thrusterParticleTimer += dt;
            if (this.thrusterParticleTimer > 0.02) {
                this.thrusterParticleTimer = 0;
                this.emitThruster();
            }
        }

        // Rüzgar veya minimum sürtünme (uzayda hava yok ama oynanabilirlik için)
        // Lander'da sürtünme eklemeyelim, saf newton fiziği zor olsun!

        // Hız limitleri (ekran dışına uçup gitmesin çok)
        if (this.vx > 800) this.vx = 800;
        if (this.vx < -800) this.vx = -800;

        // Pozisyonu güncelle
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Ekranın sağından çıkarsa solundan girsin (Pacman efekti - geniş alan hissi için)
        if (this.x < -this.width) this.x = canvas.width + this.width;
        if (this.x > canvas.width + this.width) this.x = -this.width;
        
        // Tavana çarpma engeli
        if (this.y < 20) {
            this.y = 20;
            if (this.vy < 0) this.vy = 0;
        }
    }

    emitThruster() {
        let pvx = -Math.sin(this.angle) * 5 + (Math.random() - 0.5) * 2;
        let pvy = Math.cos(this.angle) * 5 + (Math.random() - 0.5) * 2;
        
        let pX = this.x - Math.sin(this.angle) * 15;
        let pY = this.y + Math.cos(this.angle) * 15;

        for (let i = 0; i < 3; i++) {
            particles.push({
                x: pX + (Math.random() - 0.5) * 8,
                y: pY + (Math.random() - 0.5) * 8,
                vx: pvx, vy: pvy,
                life: 0.3 + Math.random() * 0.2, maxLife: 0.3 + Math.random() * 0.2,
                size: Math.random() * 4 + 2,
                color: Math.random() > 0.4 ? '#ff6600' : '#ffff00', type: 'thruster'
            });
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        // İtiş Alevi Efekti (Motor Aktifken)
        if ((keys['ArrowUp'] || keys['w']) && this.fuel > 0) {
            ctx.shadowColor = '#00f0ff';
            ctx.shadowBlur = 20 + Math.random() * 10;
            ctx.fillStyle = '#00f0ff';
            ctx.beginPath();
            ctx.moveTo(-6, 12);
            ctx.lineTo(6, 12);
            ctx.lineTo(0, 25 + Math.random() * 15);
            ctx.closePath();
            ctx.fill();
            
            // İçte sıcak sarı-beyaz çekirdek
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(-3, 12);
            ctx.lineTo(3, 12);
            ctx.lineTo(0, 18 + Math.random() * 8);
            ctx.closePath();
            ctx.fill();
        }

        ctx.shadowBlur = 0;

        // Ayaklar (Hydraulic Suspension)
        ctx.strokeStyle = '#8899aa';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        
        ctx.beginPath(); // Sol Ayak
        ctx.moveTo(-12, 5);
        ctx.lineTo(-22, 18);
        ctx.lineTo(-28, 18);
        ctx.stroke();

        ctx.beginPath(); // Sağ Ayak
        ctx.moveTo(12, 5);
        ctx.lineTo(22, 18);
        ctx.lineTo(28, 18);
        ctx.stroke();
        
        // Şok Emici Ayakkabılar (Pads)
        ctx.fillStyle = '#ffaa00';
        ctx.beginPath();
        // roundRect destekler, modern tarayıcılarda var
        if(ctx.roundRect) {
            ctx.roundRect(-32, 16, 10, 4, 2);
            ctx.fill();
            ctx.beginPath();
            ctx.roundRect(22, 16, 10, 4, 2);
            ctx.fill();
        } else {
            ctx.fillRect(-32, 16, 10, 4);
            ctx.fillRect(22, 16, 10, 4);
        }

        // Alt Gövde / Isı Kalkanı (Altın Folyo Hissi)
        let foilGrad = ctx.createLinearGradient(0, -5, 0, 8);
        foilGrad.addColorStop(0, '#e6c229');
        foilGrad.addColorStop(1, '#6b5413');
        ctx.fillStyle = foilGrad;
        if(ctx.roundRect) {
            ctx.beginPath();
            ctx.roundRect(-16, -2, 32, 14, 4);
            ctx.fill();
        } else {
            ctx.fillRect(-16, -2, 32, 14);
        }
        
        // Ana Kapsül (Gümüş Titanyum)
        let hullGrad = ctx.createRadialGradient(0, -10, 2, 0, -5, 15);
        hullGrad.addColorStop(0, '#ffffff');
        hullGrad.addColorStop(0.5, '#99aabb');
        hullGrad.addColorStop(1, '#445566');
        ctx.fillStyle = hullGrad;
        ctx.beginPath();
        ctx.arc(0, -6, 14, 0, Math.PI, true);
        ctx.fill();
        
        // Pencereler
        ctx.fillStyle = '#0a1a2a';
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -9, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Cam Parlaklığı (Glow reflection)
        ctx.fillStyle = 'rgba(0, 240, 255, 0.4)';
        ctx.beginPath();
        ctx.arc(-2, -11, 2, 0, Math.PI * 2);
        ctx.fill();

        // Yan iticiler (RCS Nozzles)
        ctx.fillStyle = '#333';
        ctx.fillRect(-18, -4, 4, 3);
        ctx.fillRect(14, -4, 4, 3);

        ctx.restore();
    }

    getBounds() {
        // Çarpışma kutusu (yaklaşık)
        return {
            x: this.x - 20,
            y: this.y - 15,
            width: 40,
            height: 35
        };
    }
}

// ==================== MERMİ SINIFI ====================
// Güçlü neon yeşil lazer - büyük, hızlı, iz bırakır
class Bullet {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vy = -14;
        this.width = 8;
        this.height = 25;
        this.alive = true;
    }

    update(dt) {
        this.y += this.vy;
        if (this.y < -30) this.alive = false;

        // Lazer izi
        if (Math.random() > 0.5) {
            particles.push({
                x: this.x + (Math.random() - 0.5) * 4,
                y: this.y + this.height,
                vx: 0, vy: 1,
                life: 0.15, maxLife: 0.15,
                size: Math.random() * 3 + 1,
                color: '#39ff14', type: 'trail'
            });
        }
    }

    draw() {
        ctx.save();
        ctx.shadowColor = '#39ff14';
        ctx.shadowBlur = 20;
        let grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.3, '#39ff14');
        grad.addColorStop(1, 'rgba(57, 255, 20, 0.3)');
        ctx.fillStyle = grad;
        ctx.fillRect(this.x - this.width / 2, this.y, this.width, this.height);

        // İç parlak çekirdek
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fillRect(this.x - 1.5, this.y + 2, 3, this.height - 4);
        ctx.restore();
    }

    getBounds() {
        return { x: this.x - this.width / 2, y: this.y, width: this.width, height: this.height };
    }
}

// ==================== METEOR SINIFI ====================
// Tüm meteorlar tek vuruşta patlar (kolay mod)
class Meteor {
    constructor(x, size) {
        this.x = x || Math.random() * (canvas.width - 60) + 30;
        this.y = -50;
        this.size = size || Math.random() * 20 + 12;
        this.vy = Math.random() * 2.5 + 1.5; // Uzay hızı artırıldı
        this.vx = (Math.random() - 0.5) * 1;
        this.rotation = 0;
        this.rotationSpeed = (Math.random() - 0.5) * 0.05;
        this.alive = true;
        this.health = 1;              // TEK VURUŞTA PATLAK!
        this.vertices = this.generateVertices();
        this.colors = ['#ff4444', '#ff6600', '#ff8800', '#cc3300'];
        this.color = this.colors[Math.floor(Math.random() * this.colors.length)];
    }

    generateVertices() {
        const verts = [];
        const numVerts = 8 + Math.floor(Math.random() * 4);
        for (let i = 0; i < numVerts; i++) {
            const angle = (i / numVerts) * Math.PI * 2;
            const radius = this.size * (0.7 + Math.random() * 0.3);
            verts.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
        }
        return verts;
    }

    update(dt) {
        this.x += this.vx;
        this.y += this.vy;
        this.rotation += this.rotationSpeed;
        if (this.y > canvas.height + 60) this.alive = false;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.beginPath();
        ctx.moveTo(this.vertices[0].x, this.vertices[0].y);
        for (let i = 1; i < this.vertices.length; i++) {
            ctx.lineTo(this.vertices[i].x, this.vertices[i].y);
        }
        ctx.closePath();
        let grad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size);
        grad.addColorStop(0, this.color);
        grad.addColorStop(1, '#441100');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();
    }

    hit() {
        this.health--;
        if (this.health <= 0) { this.alive = false; return true; }
        return false;
    }

    getBounds() {
        return { x: this.x - this.size, y: this.y - this.size, width: this.size * 2, height: this.size * 2 };
    }
}

// ==================== ROVER SINIFI ====================
class Rover {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 50;
        this.height = 30;
        this.vx = 0;
        this.vy = 0;
        this.speed = 4;
        this.maxSpeed = 6;
        this.grounded = false;
        this.gravity = 1.62;
        this.jumpForce = -8;
        this.groundLevel = 0;
        this.collectedElements = [];
    }

    update(dt) {
        if (keys['ArrowLeft'] || keys['a']) this.vx -= this.speed * dt;
        if (keys['ArrowRight'] || keys['d']) this.vx += this.speed * dt;
        if (this.vx > this.maxSpeed) this.vx = this.maxSpeed;
        if (this.vx < -this.maxSpeed) this.vx = -this.maxSpeed;
        this.speed = 6;                 // Rover hızı artırıldı
        this.maxSpeed = 9;

        if ((keys['ArrowUp'] || keys['w'] || keys[' ']) && this.grounded) {
            this.vy = this.jumpForce;
            this.grounded = false;
        }

        this.vy += this.gravity * dt * 30;
        this.x += this.vx;
        this.y += this.vy;

        this.groundLevel = canvas.height - 80;
        if (this.y + this.height / 2 >= this.groundLevel) {
            this.y = this.groundLevel - this.height / 2;
            this.vy = 0;
            this.grounded = true;
        }
        if (this.x < this.width / 2) this.x = this.width / 2;
        if (this.x > canvas.width - this.width / 2) this.x = canvas.width - this.width / 2;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);

        ctx.fillStyle = '#39ff14';
        ctx.shadowColor = '#39ff14';
        ctx.shadowBlur = 10;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
        ctx.strokeStyle = '#22cc00';
        ctx.lineWidth = 2;
        ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);

        // Anten
        ctx.beginPath();
        ctx.moveTo(0, -this.height / 2);
        ctx.lineTo(0, -this.height / 2 - 15);
        ctx.strokeStyle = '#39ff14';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -this.height / 2 - 17, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#ff0000';
        ctx.fill();

        // Göz
        ctx.beginPath();
        ctx.arc(this.width / 4, -this.height / 6, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(this.width / 4 + 1, -this.height / 6, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#000000';
        ctx.fill();

        // Tekerlekler
        ctx.shadowBlur = 0;
        [-15, 0, 15].forEach(xOff => {
            ctx.beginPath();
            ctx.arc(xOff, this.height / 2 + 5, 6, 0, Math.PI * 2);
            ctx.fillStyle = '#666';
            ctx.fill();
            ctx.strokeStyle = '#888';
            ctx.lineWidth = 2;
            ctx.stroke();
        });

        // Güneş paneli
        ctx.fillStyle = '#2244aa';
        ctx.fillRect(-this.width / 2 - 10, -this.height / 2 + 2, 12, 8);
        ctx.strokeStyle = '#4488ff';
        ctx.strokeRect(-this.width / 2 - 10, -this.height / 2 + 2, 12, 8);

        ctx.restore();
    }

    getBounds() {
        return { x: this.x - this.width / 2, y: this.y - this.height / 2, width: this.width, height: this.height };
    }
}

// ==================== TOPLANABİLİR ELEMENT ====================
class Collectable {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.size = 18;
        this.alive = true;
        this.floatPhase = Math.random() * Math.PI * 2;
        this.glow = 0;
        this.elementData = {
            'he3': { name: 'Helyum-3', color: '#00f0ff', symbol: 'He³', emoji: '💎' },
            'titanium': { name: 'Titanyum', color: '#c0c0c0', symbol: 'Ti', emoji: '⚙️' },
            'iron': { name: 'Demir', color: '#ff6644', symbol: 'Fe', emoji: '🔩' },
            'water': { name: 'Buz (Su)', color: '#88ccff', symbol: 'H₂O', emoji: '🧊' },
            'silicon': { name: 'Silisyum', color: '#ff00ff', symbol: 'Si', emoji: '💠' },
            'basalt': { name: 'Bazalt', color: '#888888', symbol: 'Ba', emoji: '🪨' }
        };
        this.data = this.elementData[type] || this.elementData['he3'];
    }

    update(dt) {
        this.floatPhase += dt * 2;
        this.glow = 0.5 + 0.5 * Math.sin(this.floatPhase * 2);
    }

    draw() {
        ctx.save();
        let offsetY = Math.sin(this.floatPhase) * 5;
        ctx.translate(this.x, this.y + offsetY);

        ctx.beginPath();
        ctx.arc(0, 0, this.size + 5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${this.hexToRgb(this.data.color)}, ${0.1 + this.glow * 0.15})`;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, -this.size);
        ctx.lineTo(this.size * 0.7, -this.size * 0.3);
        ctx.lineTo(this.size * 0.7, this.size * 0.3);
        ctx.lineTo(0, this.size);
        ctx.lineTo(-this.size * 0.7, this.size * 0.3);
        ctx.lineTo(-this.size * 0.7, -this.size * 0.3);
        ctx.closePath();
        ctx.fillStyle = this.data.color;
        ctx.globalAlpha = 0.4 + this.glow * 0.3;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = this.data.color;
        ctx.lineWidth = 2;
        ctx.shadowColor = this.data.color;
        ctx.shadowBlur = 15;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.font = '600 11px Orbitron';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.data.symbol, 0, 0);
        ctx.restore();
    }

    hexToRgb(hex) {
        let r = parseInt(hex.slice(1, 3), 16);
        let g = parseInt(hex.slice(3, 5), 16);
        let b = parseInt(hex.slice(5, 7), 16);
        return `${r}, ${g}, ${b}`;
    }

    getBounds() {
        return { x: this.x - this.size, y: this.y - this.size, width: this.size * 2, height: this.size * 2 };
    }
}

// ==================== PARÇACIK SİSTEMİ ====================
function createExplosion(x, y, color, count = 25) {
    for (let i = 0; i < count; i++) {
        let angle = (Math.PI * 2 / count) * i + Math.random() * 0.3;
        let speed = Math.random() * 6 + 2;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.6 + Math.random() * 0.4,
            maxLife: 0.6 + Math.random() * 0.4,
            size: Math.random() * 5 + 2,
            color, type: 'explosion'
        });
    }
}

function updateAndDrawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx;
        p.y += p.vy;
        let alpha = p.life / p.maxLife;
        let size = p.size * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        ctx.fill();
        ctx.globalAlpha = 1;
    }
    
    // Float texts rendering
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        let ft = floatingTexts[i];
        ft.update(dt);
        if (ft.life > 0) {
            ft.draw(ctx);
        } else {
            floatingTexts.splice(i, 1);
        }
    }
}

// ==================== EFEKTLER (Float Text) ====================
class FloatingText {
    constructor(text, x, y, color, size = 20) {
        this.text = text;
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = size;
        this.life = 1.0;
        this.vy = -30;
    }
    update(dt) {
        this.y += this.vy * dt;
        this.life -= dt;
    }
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        ctx.font = `bold ${this.size}px Orbitron`;
        ctx.textAlign = 'center';
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 4;
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

// ==================== ÇARPIŞMA ALGILAMA ====================
function checkCollision(a, b) {
    return (a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y);
}

function checkCircleCollision(ax, ay, ar, bx, by, br) {
    let dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy) < ar + br;
}

// ==================== DÜNYA VE AY ÇİZİMİ ====================
function drawEarth() {
    let progress = 1 - (gameState.distance / gameState.maxDistance);
    let earthR = 300 * (1 - progress * 0.7);
    let earthY = canvas.height + 200 + progress * 300;

    ctx.beginPath();
    ctx.arc(canvas.width / 2, earthY, earthR, 0, Math.PI * 2);
    let grad = ctx.createRadialGradient(canvas.width / 2, earthY, earthR * 0.3, canvas.width / 2, earthY, earthR);
    grad.addColorStop(0, '#4488ff');
    grad.addColorStop(0.5, '#2266cc');
    grad.addColorStop(0.8, '#1144aa');
    grad.addColorStop(1, '#002266');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(canvas.width / 2, earthY, earthR + 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(100, 180, 255, 0.3)';
    ctx.lineWidth = 8;
    ctx.stroke();
}

function drawMoon() {
    let progress = 1 - (gameState.distance / gameState.maxDistance);
    
    // Eksponansiyel büyüme (Son anda devasa olur)
    let popFactor = Math.pow(progress, 4); 
    let moonR = 20 + popFactor * 1600; 
    let moonY = -moonR + 80 + popFactor * (canvas.height + moonR * 0.4);

    ctx.beginPath();
    ctx.arc(canvas.width / 2, moonY, moonR, 0, Math.PI * 2);
    let grad = ctx.createRadialGradient(canvas.width / 2 - moonR * 0.2, moonY - moonR * 0.2, moonR * 0.1,
        canvas.width / 2, moonY, moonR);
    grad.addColorStop(0, '#e8e8e8');
    grad.addColorStop(0.5, '#cccccc');
    grad.addColorStop(1, '#888888');
    ctx.fillStyle = grad;
    ctx.fill();
    
    // Boost durumu HUD (Oyun ekranının ortasında holografik)
    if (gameState.currentMission === 'ayap1') {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 240, 255, 0.7)';
        ctx.font = 'bold 24px Orbitron';
        ctx.textAlign = 'center';
        ctx.fillText(`KALAN MESAFE: ${Math.floor(gameState.distance)} KM`, canvas.width / 2, 60);
        
        if (gameState.score >= 500) {
            ctx.fillStyle = keys['Shift'] ? '#39ff14' : '#ffaa00';
            ctx.fillText('TURBO MOTOR AKTİF (SHIFT)', canvas.width / 2, 90);
        }
        ctx.restore();
    }

    if (moonR > 40) {
        [{ dx: -0.2, dy: 0.1, r: 0.12 }, { dx: 0.15, dy: -0.2, r: 0.08 },
         { dx: 0.3, dy: 0.15, r: 0.1 }, { dx: -0.1, dy: -0.15, r: 0.06 }].forEach(c => {
            ctx.beginPath();
            ctx.arc(canvas.width / 2 + c.dx * moonR, moonY + c.dy * moonR, c.r * moonR, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(120, 120, 120, 0.4)';
            ctx.fill();
        });
    }
}

function drawMoonSurface() {
    let groundY = canvas.height - 80;

    // Uzaktaki tepeler (Parallax benzeri etki)
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let mx = 0; mx <= canvas.width; mx += 20) {
        let mh = Math.sin(mx * 0.01) * 15 + Math.sin(mx * 0.02) * 8;
        ctx.lineTo(mx, groundY - 20 - mh);
    }
    ctx.lineTo(canvas.width, groundY);
    ctx.fillStyle = 'rgba(60, 60, 75, 0.4)';
    ctx.fill();

    // Ana yüzey gradyanı
    let surfGrad = ctx.createLinearGradient(0, groundY, 0, groundY + 80);
    surfGrad.addColorStop(0, '#555566');
    surfGrad.addColorStop(0.3, '#333344');
    surfGrad.addColorStop(1, '#1a1a25');
    ctx.fillStyle = surfGrad;
    ctx.fillRect(0, groundY, canvas.width, 80);

    // Neon ufuk çizgisi
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(canvas.width, groundY);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 15;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Kraterler (Rastgele ama sabit pozisyonlu gibi görünen detaylar)
    for (let i = 0; i < 12; i++) {
        let cx = (i * 150) % canvas.width;
        let cy = groundY + 15 + (i * 7) % 50;
        let cr = 10 + (i * 3) % 25;
        
        ctx.beginPath();
        ctx.ellipse(cx, cy, cr, cr * 0.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(30, 30, 40, 0.8)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.2)';
        ctx.stroke();
    }
}

// ==================== AYAP-2: PREMIUM İNİŞ ALANI ÇİZİMİ ====================
function drawLandingEnvironment() {
    let groundY = canvas.height - 100;
    let time = Date.now() * 0.001;

    // Uzaktaki Dünya (Parallax etkisi / Ambians)
    ctx.save();
    let earthRadius = 160;
    let earthX = canvas.width - 220;
    let earthY = 180;
    
    // Dünyanın Atmosfer Glow'u
    ctx.beginPath();
    ctx.arc(earthX, earthY, earthRadius + 20, 0, Math.PI * 2);
    let atmosGrad = ctx.createRadialGradient(earthX, earthY, earthRadius, earthX, earthY, earthRadius + 20);
    atmosGrad.addColorStop(0, 'rgba(0, 150, 255, 0.4)');
    atmosGrad.addColorStop(1, 'rgba(0, 150, 255, 0)');
    ctx.fillStyle = atmosGrad;
    ctx.fill();

    // Dünya Küresi
    ctx.beginPath();
    ctx.arc(earthX, earthY, earthRadius, 0, Math.PI * 2);
    let earthGrad = ctx.createRadialGradient(earthX - 40, earthY - 40, 20, earthX, earthY, earthRadius);
    earthGrad.addColorStop(0, '#77ccff');
    earthGrad.addColorStop(0.5, '#0044bb');
    earthGrad.addColorStop(1, '#001133');
    ctx.fillStyle = earthGrad;
    ctx.fill();
    ctx.restore();

    // Uzak sıradağlar (Parallax Katmanı 3)
    ctx.fillStyle = '#1a1a24';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let i = 0; i <= canvas.width; i += 50) {
        let h = Math.sin(i * 0.01) * 35 + Math.cos(i * 0.005) * 25;
        ctx.lineTo(i, groundY - 70 + h);
    }
    ctx.lineTo(canvas.width, groundY);
    ctx.fill();

    // Orta sıradağlar (Parallax Katmanı 2)
    ctx.fillStyle = '#222230';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let i = 0; i <= canvas.width; i += 30) {
        let h = Math.sin(i * 0.02) * 20 + Math.cos(i * 0.01) * 15;
        ctx.lineTo(i, groundY - 30 + h);
    }
    ctx.lineTo(canvas.width, groundY);
    ctx.fill();

    // Ana Zemin Katmanı
    let terrainGrad = ctx.createLinearGradient(0, groundY - 20, 0, canvas.height);
    terrainGrad.addColorStop(0, '#333340');
    terrainGrad.addColorStop(0.3, '#1a1a20');
    terrainGrad.addColorStop(1, '#050508');
    
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    ctx.lineTo(lunarTerrain[0].x, lunarTerrain[0].y);
    for (let i = 1; i < lunarTerrain.length; i++) {
        ctx.lineTo(lunarTerrain[i].x, lunarTerrain[i].y);
    }
    ctx.lineTo(canvas.width, canvas.height);
    ctx.closePath();
    ctx.fillStyle = terrainGrad;
    ctx.fill();

    // Zemin Neon Sınır
    ctx.beginPath();
    ctx.moveTo(lunarTerrain[0].x, lunarTerrain[0].y);
    for (let i = 1; i < lunarTerrain.length; i++) {
        ctx.lineTo(lunarTerrain[i].x, lunarTerrain[i].y);
    }
    ctx.strokeStyle = '#4a5a6a';
    ctx.lineWidth = 3;
    ctx.stroke();

    // İniş Platformu (Premium Landing Pad)
    let pad = landingPad;
    
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 25;
    
    // Platform Gövdesi
    let padGrad = ctx.createLinearGradient(pad.x, pad.y, pad.x, pad.y + pad.height);
    padGrad.addColorStop(0, '#00b0e0');
    padGrad.addColorStop(1, '#001a33');
    ctx.fillStyle = padGrad;
    ctx.fillRect(pad.x, pad.y, pad.width, pad.height);
    
    // Çerçeve
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad.x, pad.y, pad.width, pad.height);
    ctx.shadowBlur = 0;

    // Platform Yanıp Sönen Uyarı Işıkları (Beacons)
    let blink = Math.floor(time * 3) % 2 === 0;
    ctx.fillStyle = blink ? '#ff0000' : '#440000';
    ctx.beginPath();
    ctx.arc(pad.x + 8, pad.y + 5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pad.x + pad.width - 8, pad.y + 5, 3, 0, Math.PI * 2);
    ctx.fill();

    // Lazer Guide Sınır Çizgileri (Holografik Dikey Işınlar)
    ctx.globalCompositeOperation = 'screen';
    let laserGrad1 = ctx.createLinearGradient(0, pad.y, 0, pad.y - 180);
    laserGrad1.addColorStop(0, 'rgba(0, 240, 255, 0.5)');
    laserGrad1.addColorStop(1, 'rgba(0, 240, 255, 0)');
    
    ctx.fillStyle = laserGrad1;
    ctx.fillRect(pad.x - 1, pad.y - 180, 2, 180);
    ctx.fillRect(pad.x + pad.width - 1, pad.y - 180, 2, 180);
    ctx.globalCompositeOperation = 'source-over';

    // Platform "H" Logosu
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = 'bold 18px Orbitron';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', pad.x + pad.width/2, pad.y + pad.height/2 + 2);
}

// ==================== TUŞ DİNLEYİCİLERİ ====================
document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === ' ' && gameState.screen === 'playing' && rocket && gameState.currentMission !== 'rover') {
        e.preventDefault();
        rocket.fire();
    }
    if (e.key === 'Escape' && gameState.screen === 'playing') {
        togglePause();
    }
});

document.addEventListener('keyup', (e) => { keys[e.key] = false; });

// ==================== PAUSE ====================
function togglePause() {
    gameState.paused = !gameState.paused;
    let pm = document.getElementById('pause-menu');
    if (gameState.paused) pm.classList.remove('hidden');
    else pm.classList.add('hidden');
}

function resumeGame() {
    gameState.paused = false;
    document.getElementById('pause-menu').classList.add('hidden');
}

// ==================== ANA DÖNGÜ ====================
function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    deltaTime = (timestamp - lastTime) / 1000;
    if (deltaTime > 0.1) deltaTime = 0.1;
    lastTime = timestamp;

    if (gameState.paused) { requestAnimationFrame(gameLoop); return; }

    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (gameState.screen === 'playing') {
        updateAndDrawStars();
        if (gameState.currentMission === 'rover') {
            updateRoverMission(deltaTime);
        } else if (gameState.currentMission === 'ayap2') {
            updateLandingMission(deltaTime);
        } else {
            drawEarth();
            drawMoon();
            updateSpaceMission(deltaTime);
        }
        updateAndDrawParticles(deltaTime);
        updateHUD();
    }

    requestAnimationFrame(gameLoop);
}

// ==================== BAŞLATMA ====================
function init() {
    resizeCanvas();
    generateStars();
    requestAnimationFrame(gameLoop);
}

window.addEventListener('load', init);
