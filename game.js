const FONT = '"Naikai", sans-serif';
const H = 800;
let W;

const $canvas = $('#game');
const canvas = $canvas[0];
const ctx = canvas.getContext('2d');
const caffeeImg = loadImage('image/coffee.png');

const player = {
    x: 0,
    y: H - 100,
    size: 190,
    speed: 600,
    face: 'normal',
    faceTimer: 0
};

// 浣熊的各種表情
const raccoonImgs = {
    normal: loadImage('image/raccon.png'),
    pointLoss: loadImage('image/pointLossRaccon.png'),
    hurt1: loadImage('image/bloodLoss1Raccon.png'),
    hurt2: loadImage('image/bloodLoss2Raccon.png')
};

const keys = {};

const ITEM_TYPES = [
    { name: '姊姊',   image: loadImage('image/floder.png'), score: 50,  weight: 1, phrases: ['姊姊口頭禪 1', '姊姊口頭禪 2', '姊姊口頭禪 3'] },
    { name: '瑞鍾',   image: loadImage('image/badminton.png'), score: 30,  weight: 2, phrases: ['這樣子會變得很有趣哦', '給你們加分作業吧 救救你們的期中'] },
    { name: '世聰',   image: loadImage('image/basketball.png'), score: 20,  weight: 3, phrases: ['世聰口頭禪 1', '世聰口頭禪 2', '世聰口頭禪 3'] },
    { name: '系主任', image: loadImage('image/usb.png'), score: 10,  weight: 4, phrases: ['這我不知道去找姐姐', '怎麼了 在把妹嗎', '今天來園遊會是來看妹的嗎'] },
    { name: '東華',   image: loadImage('image/apple.png'), score: -15, weight: 2, phrases: ['不要選我 我會把你當掉', '你們怎麼那麼開心？那我們上課吼', '嘎北幾in 嘎杯基out'] },
    { name: '佳衛',   image: loadImage('image/balloon.png'), score: 0,   weight: 2, damage: 1, phrases: ['怎麼還沒寫出來', '來領一個 Project'] }
];

const FACE_TIME = 0.8;      // 表情維持幾秒
const ITEM_SIZE = 70;       // 掉落物大小
const items = [];           // 場上有的掉落物

// 掉落物產出間隔
const SPAWN_START = 1.8;
const SPAWN_END = 0.8;

// 掉落物下降速度
const SPEED_START = 0.8;
const SPEED_END = 1.5;

const REF_W = 800;
let spawnTimer = 0;
let lastTime = 0;
let score = 0;
const MISS_PENALTY = -20;

// 遊戲時間
const GAME_TIME = 60;
let timeLeft = GAME_TIME;

// 血量
const MAX_LIVES = 3;
let lives = MAX_LIVES;

// 資訊欄高度
const HUD_H = 90;

// 彈幕 (口頭禪)
const DANMAKU_SPEED = 220;          // 每秒往左移動多少
const DANMAKU_LANES = [28, 64];     // 兩條軌道的 y 座標
const DANMAKU_GAP = 40;             // 同一條軌道上，兩則彈幕之間至少隔多遠
const danmakus = [];                // 目前所有的彈幕

// 遊戲狀態
let gameState = 'playing';
let endReason = '';

function loadImage(src) {
    const img = new Image();
    img.src = src;
    return img;
}

// 遊戲進度
function getProgress() {
    return 1 - timeLeft / GAME_TIME;
}

// 彈幕的範圍：咖啡右邊 ～ 倒數計時左邊
function getDanmakuArea() {
    return {
        left: 290,
        right: W - 320
    };
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

// 找出某條軌道上，最後一則彈幕的尾巴在哪裡
function getLaneTail(lane) {
    let tail = -Infinity;
    for (const d of danmakus) {
        if (d.lane === lane) tail = Math.max(tail, d.x + d.width);
    }
    return tail;
}

function addDanmaku(text) {
    // 先量出這段文字有多寬
    ctx.font = '24px ' + FONT;
    const width = ctx.measureText(text).width;

    // 選尾巴最靠左（最空）的那條軌道
    let lane = 0;
    for (let i = 1; i < DANMAKU_LANES.length; i++) {
        if (getLaneTail(i) < getLaneTail(lane)) lane = i;
    }

    // 從範圍右邊開始；如果那條軌道上一則還沒完全進來，就排在它後面
    const area = getDanmakuArea();
    const x = Math.max(area.right, getLaneTail(lane) + DANMAKU_GAP);

    danmakus.push({ text: text, width: width, lane: lane, x: x });
}

// 依照權重隨機選取掉落物
function pickType() {
    let total = 0;
    for (const t of ITEM_TYPES) total += t.weight;


    let r = Math.random() * total;
    for (const t of ITEM_TYPES) {
        if (r < t.weight) return t;
        r -= t.weight;
    }

    return ITEM_TYPES[ITEM_TYPES.length - 1];
}

// 創建該掉落物對應物件
function spawnItem() {
    const half = ITEM_SIZE / 2;
    items.push({
        type: pickType(),
        x: half + Math.random() * (W - ITEM_SIZE),
        y: -half,
        speed: (200 + Math.random() * 60) * lerp(SPEED_START, SPEED_END, getProgress())
    });
}

// 判斷是否接到
function isCatch(item) {
    const half = ITEM_SIZE / 2;

    const boxLeft = player.x - player.size * 0.25;
    const boxRight = player.x + player.size * 0.25;
    const boxTop = player.y - player.size * 0.4;
    const boxBottom = player.y;

    return item.x + half > boxLeft && item.x - half < boxRight && item.y + half > boxTop && item.y - half < boxBottom;
}

// 接到後的處理 → 加扣分(血)、口頭禪
function catchItem(item) {
    // 加分
    score += item.type.score;

    // 扣咖啡
    if (item.type.damage) lives -= item.type.damage;

    // 隨機選取該人物口頭禪
    const list = item.type.phrases;
    const text = list[Math.floor(Math.random() * list.length)];
    addDanmaku(item.type.name + '：' + text);

    // 換表情
    if (item.type.damage) setFace('hurt');
    else if (item.type.score < 0) setFace('pointLoss');
    else setFace('normal');
}

// 更新所有物件
function update(dt) {
    if (gameState !== 'playing') return;
    
    // 移動浣熊
    let dir = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) dir--;
    if (keys['ArrowRight'] || keys['KeyD']) dir++;
    
    player.x += dir * player.speed * dt;

    // 防止浣熊超出畫面
    const half = player.size / 2;
    player.x = Math.max(player.x, half);
    player.x = Math.min(player.x, W - half);
    
    // 產生掉落物
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
        spawnItem();
        const interval = lerp(SPAWN_START, SPAWN_END, getProgress());
        spawnTimer = interval / (W / REF_W); 
    }

    // 每個掉落物持續墜落
    for (const item of items) {
        item.y += item.speed * dt;
    }

    // 有無接到該掉落物
    for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        
        if (isCatch(item)) {
            catchItem(item);
            items.splice(i, 1);
        } else if (item.y - ITEM_SIZE / 2 > H) {
            if (item.type.score > 0) score += MISS_PENALTY;
            items.splice(i, 1);
        }
    }
    
    // 遊戲倒計時
    timeLeft = Math.max(0, timeLeft - dt);
    
    // 彈幕往左移，完全離開範圍就刪掉
    const area = getDanmakuArea();
    for (let i = danmakus.length - 1; i >= 0; i--) {
        const d = danmakus[i];
        d.x -= DANMAKU_SPEED * dt;
        if (d.x + d.width < area.left) danmakus.splice(i, 1);
    }

    if (lives <= 0) gameOver('咖啡喝完了');
    else if (timeLeft <= 0) gameOver('時間到了');

    // 表情倒數，時間到換回平常
    if (player.faceTimer > 0) {
        player.faceTimer -= dt;
        if (player.faceTimer <= 0) player.face = 'normal';
    }
}

// 根據視窗大小變更所有尺寸
function resize() {
    const winW = $(window).width();
    const winH = $(window).height();
    
    const scale = winH / H;
    W = winW / scale;

    $canvas.css({
        width: winW + 'px',
        height: winH + 'px'
    });
    
    const dpr = window.devicePixelRatio || 1;
    canvas.width = winW * dpr;
    canvas.height = winH * dpr;

    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}

function setFace(face) {
    player.face = face;
    player.faceTimer = (face === 'normal') ? 0 : FACE_TIME;
}

// 依照目前的表情，決定要畫哪張浣熊
function getRaccoonImg() {
    if (player.face === 'pointLoss') {
        return raccoonImgs.pointLoss;
    }
    if (player.face === 'hurt') {
        // 每 0.1 秒在兩張之間切換，看起來像在閃
        const frame = Math.floor(player.faceTimer / 0.1);
        return frame % 2 === 0 ? raccoonImgs.hurt1 : raccoonImgs.hurt2;
    }
    return raccoonImgs.normal;
}

function drawImgCentered(img, cx, cy, size) {
    if (!img.complete || img.naturalWidth === 0) return;

    const scale = size / Math.max(img.height, img.width);
    const w = scale * img.width;
    const h = scale * img.height;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

// 繪製掉落物及浣熊 (會移動的東西)
function draw() {
    // 掉落物
    ctx.fillStyle = '#f7f5ec';
    ctx.fillRect(0, 0, W, H);
    
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    for (const item of items) {
        drawImgCentered(item.type.image, item.x, item.y, ITEM_SIZE);
    }
    
    // 浣熊
    const raccoonImg = getRaccoonImg();
    const w = player.size;
    const h = player.size * raccoonImg.height / raccoonImg.width;
    ctx.drawImage(raccoonImg, player.x - w / 2, player.y - h / 2, w, h);
}

// 繪製遊戲結束畫面
function drawGameOver() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, W, H);
    
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText(endReason, W / 2, H / 2 - 80);

    ctx.font = 'bold 40px ' + FONT;
    ctx.fillText('分數：' + score, W / 2, H / 2);
    
    ctx.font = '26px ' + FONT;
    ctx.fillText('按空白鍵再玩一次', W / 2, H / 2 + 80);
}

// 繪製上方資訊欄 (固定的東西)
function drawHUD() {
    const midY = HUD_H / 2;
    
    // 框出上方區域
    // ctx.fillStyle = '#fffdf6';
    // ctx.fillRect(0, 0, W, HUD_H);
    // ctx.strokeStyle = '#555';
    // ctx.lineWidth = 2;
    // ctx.beginPath();
    // ctx.moveTo(0, HUD_H);
    // ctx.lineTo(W, HUD_H);
    // ctx.stroke();
    
    ctx.textBaseline = 'middle';
    
    // 咖啡
    for (let i = 0; i < MAX_LIVES; i++) {
        ctx.globalAlpha = i < lives ? 1 : 0.2;
        drawImgCentered(caffeeImg, 50 + i * 46, midY, 44);
    }
    ctx.globalAlpha = 1;

    // 口頭禪
    const barW = Math.min(W * 0.45, 640);
    
    ctx.textAlign = 'center';
    // 彈幕：只畫在範圍裡面
    const area = getDanmakuArea();
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.left, 0, area.right - area.left, HUD_H);
    ctx.clip();

    ctx.fillStyle = '#333';
    ctx.font = '24px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const d of danmakus) {
        ctx.fillText(d.text, d.x, DANMAKU_LANES[d.lane]);
    }

    ctx.restore();

    // 分數
    const boxW = 180;
    const boxX = W - boxW - 24;
    
    ctx.fillStyle = '#333';
    ctx.font = 'bold 28px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('SCORE ' + score, boxX + boxW / 2, midY);
    
    // 倒數計時
    ctx.fillStyle = timeLeft <= 10 ? '#d33' : '#333';
    ctx.font = 'bold 28px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('⏱ ' + Math.ceil(timeLeft), boxX - 20, midY);
    
    // 遊戲結束畫面
    if (gameState === 'over') drawGameOver();
}

// 遊戲結束 → 更改狀態
function gameOver(reason) {
    gameState = 'over';
    endReason = reason;
}

// 重新開始 → 回到初始狀態
function resetGame() {
    items.length = 0;
    score = 0;
    lives = MAX_LIVES;
    timeLeft = GAME_TIME;
    danmakus.length = 0;
    spawnTimer = 0;
    player.x = W / 2;
    gameState = 'playing';
    setFace('normal');
}

// 改變視窗大小時重設尺寸
$(window).on('resize', function() {
    resize();
});

// 按下按鍵
$(document).on('keydown', function(e) {
    keys[e.code] = true;

    // 空白鍵 → 重啟遊戲
    if (e.code === 'Space' && gameState === 'over') resetGame();
});

// 放開按鍵
$(document).on('keyup', function(e) {
    keys[e.code] = false;
});

// 切視窗 (讓浣熊停止走動)
$(window).on('blur', function() {
    for (const k in keys) keys[k] = false;
});

// main loop
function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    update(dt);
    draw();
    drawHUD();

    requestAnimationFrame(loop);
}

// document ready
$(function() {
    resize();
    player.x = W / 2;

    // 收集遊戲裡會出現的文字
    let text = '浣熊生存危機咖啡續命口頭禪時間到了咖啡喝完分數按空白鍵再玩一次SCORE0123456789:：「」';
    for (const t of ITEM_TYPES) {
        text += t.name + t.phrases.join('');
    }

    // 等字體下載完再開始遊戲
    document.fonts.load('24px "Naikai"', text).finally(function() {
        lastTime = performance.now();
        requestAnimationFrame(loop);
    });
});
