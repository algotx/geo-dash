const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Responsive canvas sizing
let scale = 1;
function resizeCanvas() {
    const container = document.getElementById('game-container');
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    
    // Base dimensions
    const baseWidth = 1200;
    const baseHeight = 600;
    
    // Calculate scale to fit screen while maintaining aspect ratio
    const scaleX = containerWidth / baseWidth;
    const scaleY = containerHeight / baseHeight;
    scale = Math.min(scaleX, scaleY, 1);
    
    canvas.width = baseWidth;
    canvas.height = baseHeight;
    canvas.style.width = (baseWidth * scale) + 'px';
    canvas.style.height = (baseHeight * scale) + 'px';
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Game state
let gameState = 'start'; // start, playing, gameOver
let score = 0;
let bestScore = localStorage.getItem('bestScore') || 0;
let gameSpeed = 11;
let frame = 0;
let obstacleSpawnRate = 55; // Lower = faster spawning

// Particle system
class Particle {
    constructor(x, y, color, vx, vy) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = vx;
        this.vy = vy;
        this.life = 1;
        this.size = Math.random() * 4 + 2;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.2;
        this.life -= 0.02;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.restore();
    }
}

let particles = [];

// Power-up coins
let coins = [];
let coinTimer = 0;
let powerUpActive = false;
let powerUpTimer = 0;

class Coin {
    constructor() {
        this.x = canvas.width;
        this.y = canvas.height - 200 - Math.random() * 100;
        this.size = 25;
        this.collected = false;
        this.rotation = 0;
        this.pulseSize = 0;
    }

    update() {
        this.x -= gameSpeed;
        this.rotation += 0.1;
        this.pulseSize = Math.sin(frame * 0.1) * 3;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.size / 2, this.y + this.size / 2);
        ctx.rotate(this.rotation);
        
        // Outer glow
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size + this.pulseSize);
        gradient.addColorStop(0, '#ffff00');
        gradient.addColorStop(0.5, '#ffaa00');
        gradient.addColorStop(1, 'rgba(255, 170, 0, 0)');
        
        ctx.fillStyle = gradient;
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#ffff00';
        ctx.beginPath();
        ctx.arc(0, 0, this.size + this.pulseSize, 0, Math.PI * 2);
        ctx.fill();
        
        // Coin body
        ctx.fillStyle = '#ffdd00';
        ctx.beginPath();
        ctx.arc(0, 0, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner circle
        ctx.fillStyle = '#ffaa00';
        ctx.beginPath();
        ctx.arc(0, 0, this.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        
        // Star symbol
        ctx.fillStyle = '#ffff00';
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 0);
        
        // Border
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.size, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.restore();
    }
}

// Player
const player = {
    x: 150,
    y: canvas.height - 140,
    width: 40,
    height: 40,
    velocityY: 0,
    gravity: 1.2,
    jumpPower: -18,
    baseJumpPower: -18,
    isJumping: false,
    canDoubleJump: false,
    hasDoubleJumped: false,
    rotation: 0,
    color: '#00ffff',
    trail: []
};

// Obstacles
let obstacles = [];
let obstacleTimer = 0;

class Obstacle {
    constructor(type) {
        this.type = type;
        this.width = 40;
        this.height = Math.random() * 50 + 50; // Reduced max height
        this.x = canvas.width;
        this.y = canvas.height - 100 - this.height;
        this.passed = false;
        this.animOffset = Math.random() * Math.PI * 2;
        this.pulseSpeed = Math.random() * 0.05 + 0.03;
        
        if (type === 'spike') {
            this.width = 45;
            this.height = Math.random() * 40 + 45; // Reduced
            this.y = canvas.height - 100 - this.height;
        } else if (type === 'floating') {
            this.y = canvas.height - 140 - player.height + 5;
            this.height = 35;
            this.width = Math.random() * 70 + 90;
        } else if (type === 'double') {
            this.width = 50;
            this.height = 55; // Reduced
            this.y = canvas.height - 100 - this.height;
        } else if (type === 'tall') {
            this.width = 35;
            this.height = Math.random() * 50 + 90; // Reduced max
            this.y = canvas.height - 100 - this.height;
        } else if (type === 'low') {
            this.y = canvas.height - 140 - player.height - 25;
            this.height = 35;
            this.width = Math.random() * 60 + 80;
        } else if (type === 'high') {
            this.y = canvas.height - 140 - player.height - 90;
            this.height = 35;
            this.width = Math.random() * 60 + 80;
        } else if (type === 'moving') {
            this.width = 45;
            this.height = 60; // Reduced
            this.baseY = canvas.height - 100 - this.height;
            this.y = this.baseY;
            this.moveRange = 35; // Reduced range
            this.moveSpeed = 0.08;
        } else if (type === 'triple') {
            this.width = 60;
            this.height = 60; // Reduced
            this.y = canvas.height - 100 - this.height;
        } else if (type === 'wave') {
            this.width = 100;
            this.height = 40;
            this.y = canvas.height - 140 - player.height - 10;
            this.waveSpeed = 0.1;
        } else if (type === 'laser') {
            this.width = 15;
            this.height = Math.random() * 60 + 100; // Reduced max
            this.y = canvas.height - 100 - this.height;
            this.charging = true;
            this.chargeTime = 0;
        }
    }

    update() {
        this.x -= gameSpeed;
        
        // Moving obstacle animation
        if (this.type === 'moving') {
            this.y = this.baseY + Math.sin(frame * this.moveSpeed + this.animOffset) * this.moveRange;
        }
        
        // Wave obstacle animation
        if (this.type === 'wave') {
            this.y = canvas.height - 140 - player.height - 10 + Math.sin(frame * this.waveSpeed + this.animOffset) * 30;
        }
        
        // Laser charging
        if (this.type === 'laser' && this.charging) {
            this.chargeTime++;
            if (this.chargeTime > 30) {
                this.charging = false;
            }
        }
    }

    draw() {
        ctx.save();
        
        // Pulsing effect for all obstacles
        const pulse = Math.sin(frame * this.pulseSpeed + this.animOffset) * 0.1 + 1;
        
        if (this.type === 'spike') {
            ctx.shadowBlur = 25 * pulse;
            ctx.shadowColor = '#ff00ff';
            
            const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
            gradient.addColorStop(0, '#ff00ff');
            gradient.addColorStop(0.5, '#ff0099');
            gradient.addColorStop(1, '#8b00ff');
            ctx.fillStyle = gradient;
            
            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 2, this.y);
            ctx.lineTo(this.x + this.width, this.y + this.height);
            ctx.lineTo(this.x, this.y + this.height);
            ctx.closePath();
            ctx.fill();
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.stroke();
            
            // Inner glow
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 2, this.y + 10);
            ctx.lineTo(this.x + this.width - 10, this.y + this.height - 10);
            ctx.lineTo(this.x + 10, this.y + this.height - 10);
            ctx.closePath();
            ctx.fill();
        } else if (this.type === 'floating' || this.type === 'low' || this.type === 'high') {
            const gradient = ctx.createLinearGradient(this.x, this.y, this.x + this.width, this.y);
            gradient.addColorStop(0, '#ff6b00');
            gradient.addColorStop(0.5, '#ffff00');
            gradient.addColorStop(1, '#ff6b00');
            
            ctx.fillStyle = gradient;
            ctx.shadowBlur = 30 * pulse;
            ctx.shadowColor = '#ffff00';
            ctx.fillRect(this.x, this.y, this.width, this.height);
            
            // Animated stripes
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            for (let i = 0; i < this.width; i += 15) {
                ctx.beginPath();
                ctx.moveTo(this.x + i, this.y);
                ctx.lineTo(this.x + i, this.y + this.height);
                ctx.stroke();
            }
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.strokeRect(this.x, this.y, this.width, this.height);
        } else if (this.type === 'double') {
            const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
            gradient.addColorStop(0, '#ff0000');
            gradient.addColorStop(0.5, '#ff3300');
            gradient.addColorStop(1, '#ff6600');
            
            ctx.fillStyle = gradient;
            ctx.shadowBlur = 30 * pulse;
            ctx.shadowColor = '#ff0000';
            
            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 4, this.y);
            ctx.lineTo(this.x + this.width / 2, this.y + this.height);
            ctx.lineTo(this.x, this.y + this.height);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(this.x + 3 * this.width / 4, this.y);
            ctx.lineTo(this.x + this.width, this.y + this.height);
            ctx.lineTo(this.x + this.width / 2, this.y + this.height);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (this.type === 'tall') {
            const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
            gradient.addColorStop(0, '#00ffff');
            gradient.addColorStop(0.5, '#00ccff');
            gradient.addColorStop(1, '#0080ff');
            
            ctx.fillStyle = gradient;
            ctx.shadowBlur = 30 * pulse;
            ctx.shadowColor = '#00ffff';
            ctx.fillRect(this.x, this.y, this.width, this.height);
            
            // Animated energy lines
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 2;
            for (let i = 0; i < this.height; i += 20) {
                const offset = (frame * 2) % 20;
                ctx.beginPath();
                ctx.moveTo(this.x, this.y + i + offset);
                ctx.lineTo(this.x + this.width, this.y + i + offset);
                ctx.stroke();
            }
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.strokeRect(this.x, this.y, this.width, this.height);
        } else if (this.type === 'moving') {
            const gradient = ctx.createRadialGradient(
                this.x + this.width / 2, this.y + this.height / 2, 0,
                this.x + this.width / 2, this.y + this.height / 2, this.width
            );
            gradient.addColorStop(0, '#ff00ff');
            gradient.addColorStop(0.5, '#ff0099');
            gradient.addColorStop(1, '#cc0099');
            
            ctx.fillStyle = gradient;
            ctx.shadowBlur = 35 * pulse;
            ctx.shadowColor = '#ff00ff';
            
            ctx.beginPath();
            ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.stroke();
            
            // Rotating inner circle
            ctx.save();
            ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
            ctx.rotate(frame * 0.05);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.lineWidth = 2;
            for (let i = 0; i < 8; i++) {
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(this.width / 3, 0);
                ctx.stroke();
                ctx.rotate(Math.PI / 4);
            }
            ctx.restore();
        } else if (this.type === 'triple') {
            const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
            gradient.addColorStop(0, '#00ff00');
            gradient.addColorStop(0.5, '#00ff99');
            gradient.addColorStop(1, '#00cc66');
            
            ctx.fillStyle = gradient;
            ctx.shadowBlur = 30 * pulse;
            ctx.shadowColor = '#00ff00';
            
            // Three spikes
            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.moveTo(this.x + (i * this.width / 3) + this.width / 6, this.y);
                ctx.lineTo(this.x + (i * this.width / 3) + this.width / 3, this.y + this.height);
                ctx.lineTo(this.x + (i * this.width / 3), this.y + this.height);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        } else if (this.type === 'wave') {
            const gradient = ctx.createLinearGradient(this.x, this.y, this.x + this.width, this.y);
            gradient.addColorStop(0, '#9900ff');
            gradient.addColorStop(0.5, '#cc00ff');
            gradient.addColorStop(1, '#9900ff');
            
            ctx.fillStyle = gradient;
            ctx.shadowBlur = 35 * pulse;
            ctx.shadowColor = '#9900ff';
            
            // Wavy shape
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            for (let i = 0; i <= this.width; i += 5) {
                const waveY = this.y + Math.sin((i + frame * 3) * 0.1) * 8;
                ctx.lineTo(this.x + i, waveY);
            }
            ctx.lineTo(this.x + this.width, this.y + this.height);
            for (let i = this.width; i >= 0; i -= 5) {
                const waveY = this.y + this.height + Math.sin((i + frame * 3) * 0.1) * 8;
                ctx.lineTo(this.x + i, waveY);
            }
            ctx.closePath();
            ctx.fill();
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.stroke();
        } else if (this.type === 'laser') {
            if (this.charging) {
                // Charging effect
                const chargeAlpha = this.chargeTime / 30;
                ctx.globalAlpha = chargeAlpha;
                ctx.fillStyle = '#ff0000';
                ctx.shadowBlur = 40 * chargeAlpha;
                ctx.shadowColor = '#ff0000';
                ctx.fillRect(this.x, this.y, this.width, this.height);
                
                // Warning lines
                ctx.strokeStyle = '#ffff00';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 5]);
                ctx.strokeRect(this.x - 2, this.y - 2, this.width + 4, this.height + 4);
                ctx.setLineDash([]);
            } else {
                // Full laser
                const gradient = ctx.createLinearGradient(this.x, this.y, this.x + this.width, this.y);
                gradient.addColorStop(0, '#ff0000');
                gradient.addColorStop(0.5, '#ff3333');
                gradient.addColorStop(1, '#ff0000');
                
                ctx.fillStyle = gradient;
                ctx.shadowBlur = 50;
                ctx.shadowColor = '#ff0000';
                ctx.fillRect(this.x, this.y, this.width, this.height);
                
                // Energy core
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(this.x + this.width / 4, this.y, this.width / 2, this.height);
                
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 3;
                ctx.strokeRect(this.x, this.y, this.width, this.height);
            }
        } else {
            const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
            gradient.addColorStop(0, '#ff0080');
            gradient.addColorStop(0.5, '#ff0066');
            gradient.addColorStop(1, '#7928ca');
            
            ctx.fillStyle = gradient;
            ctx.shadowBlur = 25 * pulse;
            ctx.shadowColor = '#ff0080';
            ctx.fillRect(this.x, this.y, this.width, this.height);
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.strokeRect(this.x, this.y, this.width, this.height);
        }
        
        ctx.restore();
    }
}

// Background elements
class Star {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 1;
        this.speed = Math.random() * 0.5 + 0.2;
        this.opacity = Math.random();
        this.twinkleSpeed = Math.random() * 0.02 + 0.01;
    }

    update() {
        this.x -= this.speed;
        if (this.x < 0) {
            this.x = canvas.width;
            this.y = Math.random() * canvas.height;
        }
        this.opacity += this.twinkleSpeed;
        if (this.opacity > 1 || this.opacity < 0.3) {
            this.twinkleSpeed *= -1;
        }
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.fillStyle = '#ffffff';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ffffff';
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.restore();
    }
}

let stars = [];
for (let i = 0; i < 100; i++) {
    stars.push(new Star());
}

// Wave background effect
function drawWaveBackground() {
    const waveHeight = 50;
    const waveCount = 3;
    
    for (let w = 0; w < waveCount; w++) {
        ctx.save();
        ctx.globalAlpha = 0.3 - w * 0.1;
        
        const gradient = ctx.createLinearGradient(0, canvas.height - 200 + w * 50, 0, canvas.height);
        gradient.addColorStop(0, `rgba(138, 43, 226, ${0.3 - w * 0.1})`);
        gradient.addColorStop(1, `rgba(75, 0, 130, ${0.5 - w * 0.1})`);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(0, canvas.height);
        
        for (let x = 0; x < canvas.width; x += 10) {
            const y = canvas.height - 100 - w * 30 + Math.sin((x + frame * 2 + w * 100) * 0.01) * waveHeight;
            ctx.lineTo(x, y);
        }
        
        ctx.lineTo(canvas.width, canvas.height);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}

// Draw player
function drawPlayer() {
    ctx.save();
    ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
    ctx.rotate(player.rotation);
    
    // Player glow
    ctx.shadowBlur = 30;
    ctx.shadowColor = player.color;
    
    // Player body
    const gradient = ctx.createLinearGradient(-player.width / 2, -player.height / 2, player.width / 2, player.height / 2);
    gradient.addColorStop(0, player.color);
    gradient.addColorStop(1, '#0080ff');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(-player.width / 2, -player.height / 2, player.width, player.height);
    
    // Player border
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(-player.width / 2, -player.height / 2, player.width, player.height);
    
    // Inner detail
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(-player.width / 4, -player.height / 4, player.width / 2, player.height / 2);
    
    ctx.restore();
    
    // Trail effect
    if (gameState === 'playing') {
        player.trail.push({ x: player.x, y: player.y, life: 1 });
        if (player.trail.length > 15) player.trail.shift();
        
        player.trail.forEach((t, i) => {
            ctx.save();
            ctx.globalAlpha = t.life * 0.5;
            ctx.fillStyle = player.color;
            ctx.shadowBlur = 15;
            ctx.shadowColor = player.color;
            const size = player.width * t.life;
            ctx.fillRect(t.x + (player.width - size) / 2, t.y + (player.height - size) / 2, size, size);
            ctx.restore();
            t.life -= 0.05;
        });
    }
}

// Ground
function drawGround() {
    const groundY = canvas.height - 100;
    
    // Animated ground
    ctx.save();
    const gradient = ctx.createLinearGradient(0, groundY, 0, canvas.height);
    gradient.addColorStop(0, '#4a0e4e');
    gradient.addColorStop(1, '#1a0a2e');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, groundY, canvas.width, 100);
    
    // Ground line with glow
    ctx.strokeStyle = '#ff00ff';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#ff00ff';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(canvas.width, groundY);
    ctx.stroke();
    
    // Animated ground pattern
    ctx.strokeStyle = '#8b00ff';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 10;
    for (let x = (frame * 2) % 40; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    ctx.restore();
}

// Input handling
function jump() {
    if (gameState === 'start') {
        gameState = 'playing';
        document.getElementById('instructions').classList.add('hidden');
    } else if (gameState === 'playing') {
        // First jump
        if (!player.isJumping) {
            player.velocityY = player.jumpPower;
            player.isJumping = true;
            player.canDoubleJump = true;
            player.hasDoubleJumped = false;
            
            // Jump particles
            for (let i = 0; i < 10; i++) {
                particles.push(new Particle(
                    player.x + player.width / 2,
                    player.y + player.height,
                    player.color,
                    (Math.random() - 0.5) * 4,
                    Math.random() * 2
                ));
            }
        }
        // Double jump
        else if (player.canDoubleJump && !player.hasDoubleJumped) {
            player.velocityY = player.jumpPower * 0.85; // Slightly weaker double jump
            player.hasDoubleJumped = true;
            player.canDoubleJump = false;
            player.color = '#ffff00'; // Change color on double jump
            
            // Double jump particles (different color)
            for (let i = 0; i < 15; i++) {
                particles.push(new Particle(
                    player.x + player.width / 2,
                    player.y + player.height / 2,
                    '#ffff00',
                    (Math.random() - 0.5) * 6,
                    (Math.random() - 0.5) * 6
                ));
            }
            
            // Reset color after a moment
            setTimeout(() => {
                if (gameState === 'playing') {
                    player.color = '#00ffff';
                }
            }, 200);
        }
    } else if (gameState === 'gameOver') {
        resetGame();
    }
}

document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        e.preventDefault();
        jump();
    }
});

canvas.addEventListener('click', jump);

// Touch controls for mobile
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    jump();
});

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
});

// Collision detection
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// Update game
function update() {
    if (gameState !== 'playing') return;
    
    frame++;
    
    // Update player
    player.velocityY += player.gravity;
    player.y += player.velocityY;
    
    // Rotation effect
    if (player.isJumping) {
        player.rotation += 0.15;
    }
    
    // Ground collision
    const groundY = canvas.height - 100 - player.height;
    if (player.y >= groundY) {
        player.y = groundY;
        player.velocityY = 0;
        player.isJumping = false;
        player.canDoubleJump = false;
        player.hasDoubleJumped = false;
        player.rotation = 0;
        player.color = '#00ffff'; // Reset color when landing
    }
    
    // Spawn obstacles - gets faster as score increases
    obstacleTimer++;
    if (obstacleTimer > obstacleSpawnRate) {
        const types = ['spike', 'regular', 'floating', 'double', 'tall', 'low', 'high', 'moving', 'triple', 'wave', 'laser'];
        const type = types[Math.floor(Math.random() * types.length)];
        obstacles.push(new Obstacle(type));
        obstacleTimer = 0;
        
        // Progressively spawn obstacles faster
        if (obstacleSpawnRate > 25) {
            obstacleSpawnRate -= 0.5;
        }
    }
    
    // Spawn coins rarely (1 in 200 chance per frame when no coin exists)
    coinTimer++;
    if (coins.length === 0 && coinTimer > 100 && Math.random() < 0.005) {
        coins.push(new Coin());
        coinTimer = 0;
    }
    
    // Update coins
    coins.forEach((coin, index) => {
        coin.update();
        
        // Check if player collected coin
        const coinHitbox = {
            x: coin.x,
            y: coin.y,
            width: coin.size * 2,
            height: coin.size * 2
        };
        
        if (checkCollision(player, coinHitbox) && !coin.collected) {
            coin.collected = true;
            powerUpActive = true;
            powerUpTimer = 300; // 5 seconds at 60fps
            player.jumpPower = player.baseJumpPower * 1.4; // 40% stronger jump
            
            // Coin collection particles
            for (let i = 0; i < 20; i++) {
                particles.push(new Particle(
                    coin.x + coin.size,
                    coin.y + coin.size,
                    '#ffff00',
                    (Math.random() - 0.5) * 8,
                    (Math.random() - 0.5) * 8
                ));
            }
            
            coins.splice(index, 1);
        }
        
        // Remove off-screen coins
        if (coin.x + coin.size * 2 < 0) {
            coins.splice(index, 1);
        }
    });
    
    // Update power-up timer
    if (powerUpActive) {
        powerUpTimer--;
        document.getElementById('powerup-indicator').classList.remove('hidden');
        document.getElementById('powerup-indicator').textContent = `⚡ SUPER JUMP (${Math.ceil(powerUpTimer / 60)}s) ⚡`;
        
        if (powerUpTimer <= 0) {
            powerUpActive = false;
            player.jumpPower = player.baseJumpPower;
            document.getElementById('powerup-indicator').classList.add('hidden');
        }
        
        // Flash player color when power-up is active
        if (powerUpTimer % 20 < 10) {
            player.color = '#ffff00';
        } else {
            player.color = '#00ffff';
        }
        
        // Warning flash when power-up is about to end
        if (powerUpTimer < 60 && powerUpTimer % 10 < 5) {
            player.color = '#ff8800';
        }
    } else {
        document.getElementById('powerup-indicator').classList.add('hidden');
        if (!player.isJumping || player.y >= canvas.height - 100 - player.height) {
            player.color = '#00ffff';
        }
    }
    
    // Update obstacles
    obstacles.forEach((obs, index) => {
        obs.update();
        
        // Check collision
        if (checkCollision(player, obs)) {
            gameState = 'gameOver';
            document.getElementById('game-over').classList.remove('hidden');
            document.getElementById('final-score').textContent = score;
            
            if (score > bestScore) {
                bestScore = score;
                localStorage.setItem('bestScore', bestScore);
                document.getElementById('best').textContent = 'Best: ' + bestScore;
            }
            
            // Explosion particles
            for (let i = 0; i < 30; i++) {
                particles.push(new Particle(
                    player.x + player.width / 2,
                    player.y + player.height / 2,
                    ['#ff00ff', '#00ffff', '#ffff00'][Math.floor(Math.random() * 3)],
                    (Math.random() - 0.5) * 10,
                    (Math.random() - 0.5) * 10
                ));
            }
        }
        
        // Score points
        if (!obs.passed && obs.x + obs.width < player.x) {
            obs.passed = true;
            score++;
            document.getElementById('score').textContent = 'Score: ' + score;
            
            // Increase difficulty - speed increases every 2 points
            if (score % 2 === 0 && gameSpeed < 18) {
                gameSpeed += 0.5;
            }
        }
        
        // Remove off-screen obstacles
        if (obs.x + obs.width < 0) {
            obstacles.splice(index, 1);
        }
    });
    
    // Update particles
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => p.update());
    
    // Update stars
    stars.forEach(s => s.update());
}

// Draw game
function draw() {
    // Clear canvas
    ctx.fillStyle = '#0a0a1f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw stars
    stars.forEach(s => s.draw());
    
    // Draw wave background
    drawWaveBackground();
    
    // Draw ground
    drawGround();
    
    // Draw obstacles
    obstacles.forEach(obs => obs.draw());
    
    // Draw coins
    coins.forEach(coin => coin.draw());
    
    // Draw player
    drawPlayer();
    
    // Draw particles
    particles.forEach(p => p.draw());
}

// Reset game
function resetGame() {
    gameState = 'playing';
    score = 0;
    gameSpeed = 11;
    obstacleSpawnRate = 55;
    player.y = canvas.height - 140;
    player.velocityY = 0;
    player.isJumping = false;
    player.canDoubleJump = false;
    player.hasDoubleJumped = false;
    player.rotation = 0;
    player.color = '#00ffff';
    player.jumpPower = player.baseJumpPower;
    player.trail = [];
    obstacles = [];
    particles = [];
    coins = [];
    obstacleTimer = 0;
    coinTimer = 0;
    powerUpActive = false;
    powerUpTimer = 0;
    document.getElementById('score').textContent = 'Score: 0';
    document.getElementById('game-over').classList.add('hidden');
}

// Game loop
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Initialize
document.getElementById('best').textContent = 'Best: ' + bestScore;
gameLoop();
