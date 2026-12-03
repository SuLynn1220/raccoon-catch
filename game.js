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
    { name: '姊姊', title: '系辦總管', story: '系辦大小事一手包辦，桌上永遠一疊資料夾', image: loadImage('image/floder.png'), score: 50,  weight: 1, phrases: ['你真的超級棒的！', '姊姊很為你們驕傲', '希望你們能越來越好'] },
    { name: '瑞鍾', title: '羽球強者', story: '傳說有學長找她單挑羽球，結果輸了', image: loadImage('image/badminton.png'), score: 30,  weight: 2, phrases: ['這樣子會變得很有趣哦', '給你們加分作業吧 救救你們的期中'] },
    { name: '世聰', title: '籃球達人', story: '離散沒過？籃球單挑贏他就讓你過', image: loadImage('image/basketball.png'), score: 20,  weight: 3, phrases: ['這很難嗎？應該蠻簡單的吧！', '今天來好少人', '（點頭燦笑）'] },
    { name: '系主任', title: '資安高手', story: '小心你的電腦被他的隨身碟入侵', image: loadImage('image/usb.png'), score: 10,  weight: 4, phrases: ['這我不知道去找姐姐', '怎麼了 在把妹嗎', '今天來園遊會是來看妹的嗎'] },
    { name: '東華', title: 'Mac愛好者', story: 'Mac 資深用戶，隨時都在推坑', image: loadImage('image/apple.png'), score: -15, weight: 2, phrases: ['不要選我 我會把你當掉', '你們怎麼那麼開心？那我們上課吼', '嘎北幾in 嘎杯基out'] },
    { name: '佳衛', title: '氣球殺手', story: '解一題發一顆氣球，辦公室氣球滿天飛', image: loadImage('image/balloon.png'), score: 0,   weight: 2, damage: 1, phrases: ['怎麼還沒寫出來', '來領一個 Project'] }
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

// 資訊列左右兩邊各留多寬
const HUD_SIDE = 300;

// 彈幕 (口頭禪)
const DANMAKU_SPEED = 220;          // 每秒往左移動多少
const DANMAKU_LANES = [31, 59];     // 兩條軌道的 y 座標
const DANMAKU_GAP = 40;             // 同一條軌道上，兩則彈幕之間至少隔多遠
const danmakus = [];                // 目前所有的彈幕

// 遊戲狀態
let gameState = 'title';
let endReason = '';

// 目前玩家
let currentPlayer = null;

// 學號格式：一個英文字母 + 8 個數字
const ID_PATTERN = /^[A-Z]\d{8}$/;

const STORAGE_KEY = 'raccoon-leaderboard';

let lastResult = null;

const catchCounts = {};   // 這場接到每位老師幾次
let killer = null;        // 最後一個扣咖啡的老師

// 結束畫面的浣熊
const ENDING_IMGS = {
    sleep: 'image/sleepRaccon.png',
    first: 'image/surpriseRaccon.png',
    cheer: 'image/catchRaccon.png',
    trash: 'image/garbageCanRaccon.png'
};

const RESULT_TIME = 20000;   // 結束畫面停留多久後自動回到首頁（毫秒）
let resultTimer = null;

// 底片邊條
const FILM_W = 56;          // 邊條寬度
const HOLE_H = 18;          // 齒孔高度
const HOLE_GAP = 22;        // 齒孔之間的間隔
const FILM_SPEED = 40;      // 齒孔往下跑的速度（每秒）
let filmOffset = 0;         // 齒孔目前往下移了多少

// 地上虛線
const GROUND_Y = H - 22;

let take = 1;   // 這位玩家第幾次演出

const popups = [];          // 目前畫面上跳出來的分數
const POPUP_TIME = 0.8;     // 每個顯示幾秒

const COUNTDOWN_TIME = 3.8;   // 倒數總長：3、2、1 各 1 秒，「開拍！」0.8 秒
const GO_TIME = 0.8;          // 「開拍！」顯示多久
const CUT_TIME = 1.2;         // 「卡！」顯示多久
let countdown = 0;
let cutTimer = 0;

function addPopup(text, x, y, color) {
    popups.push({ text: text, x: x, y: y, color: color, timer: POPUP_TIME });
}

// 進入售票口
function goRegister() {
    gameState = 'register';
    showScreen('register');
    $('#playerName').val('');
    $('#playerId').val('');
    $('#registerError').text('');
    $('#playerName').focus();   // 游標直接放在姓名欄
}

// 只顯示指定的畫面；傳 null 就是全部隱藏（遊戲中）
function showScreen(id) {
    $('.screen').removeClass('active');
    if (id) $('#' + id).addClass('active');
    else document.activeElement.blur();
}

// 回到開始畫面
function goTitle() {
    gameState = 'title';
    renderLeaderboard(loadRecords());
    showScreen('title');
}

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

// 彈幕的範圍：左右對稱，所以一定置中
function getDanmakuArea() {
    return {
        left: HUD_SIDE,
        right: W - HUD_SIDE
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

// 畫底片
function drawFilmStrips() {
    const period = HOLE_H + HOLE_GAP;
    const startY = (filmOffset % period) - period;

    for (const x of [0, W - FILM_W]) {
        // 黑色邊條
        ctx.fillStyle = '#2C2C2A';
        ctx.fillRect(x, 0, FILM_W, H);

        // 米色齒孔
        ctx.fillStyle = '#F7EEDC';
        for (let y = startY; y < H; y += period) {
            ctx.fillRect(x + 14, y, FILM_W - 28, HOLE_H);
        }
    }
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
        x: FILM_W + half + Math.random() * (W - FILM_W * 2 - ITEM_SIZE),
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
    if (item.type.damage) {
        lives -= item.type.damage;
        killer = item.type;
    }

    // 隨機選取該人物口頭禪
    const list = item.type.phrases;
    const text = list[Math.floor(Math.random() * list.length)];
    addDanmaku(text);

    // 換表情
    if (item.type.damage) setFace('hurt');
    else if (item.type.score < 0) setFace('pointLoss');
    else setFace('normal');

    catchCounts[item.type.name]++;

    // 跳出分數
    if (item.type.damage) {
        addPopup('咖啡 −' + item.type.damage, item.x, item.y, '#A32D2D');
    } else if (item.type.score > 0) {
        addPopup('+' + item.type.score, item.x, item.y, '#3B6D11');
    } else {
        addPopup('−' + Math.abs(item.type.score), item.x, item.y, '#A32D2D');
    }
}

// 更新所有物件
function update(dt) {
    // 倒數中：只扣倒數時間，遊戲還不開始
    if (gameState === 'countdown') {
        countdown -= dt;
        if (countdown <= 0) gameState = 'playing';
        return;
    }
    
    // 喊卡中：停一下，再顯示結束畫面
    if (gameState === 'cut') {
        cutTimer -= dt;
        if (cutTimer <= 0) {
            gameState = 'over';
            showResult();
        }
        return;
    }
    
    if (gameState !== 'playing') return;

    // 移動底片
    filmOffset += FILM_SPEED * dt;
    
    // 移動浣熊
    let dir = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) dir--;
    if (keys['ArrowRight'] || keys['KeyD']) dir++;
    
    player.x += dir * player.speed * dt;

    // 防止浣熊超出畫面
    const half = player.size / 2;
    if (player.x < FILM_W + half) player.x = FILM_W + half;
    if (player.x > W - FILM_W - half) player.x = W - FILM_W - half;
    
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
            if (item.type.score > 0) {
                score += MISS_PENALTY;
                addPopup('−' + Math.abs(MISS_PENALTY), item.x, GROUND_Y - 24, '#A32D2D');
            }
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

    // 跳出來的分數：往上飄，時間到就刪掉
    for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 60 * dt;       // 每秒往上 60
        p.timer -= dt;
        if (p.timer <= 0) popups.splice(i, 1);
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

    // 海報照 1400 × 800 設計，依照視窗大小等比例縮放
    const screenScale = Math.min(winW / 1400, winH / 800);
    $('.poster, .booth, .ending').css('transform', 'scale(' + screenScale + ')');
}

// 設定目前浣熊狀態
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

function drawCountdown() {
    const cx = W / 2;
    const cy = (HUD_H + GROUND_Y) / 2;   // 遊戲區域的正中間

    // 半透明的暗色遮罩
    ctx.fillStyle = 'rgba(44, 44, 42, 0.35)';
    ctx.fillRect(FILM_W, HUD_H, W - FILM_W * 2, H - HUD_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (countdown > GO_TIME) {
        const n = Math.ceil(countdown - GO_TIME);       // 3、2、1
        const frac = (countdown - GO_TIME) % 1;         // 這一秒還剩多少：1 → 0
        const r = 150;

        // 底圓
        ctx.fillStyle = '#FAEEDA';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        // 掃過去的扇形
        ctx.fillStyle = '#F5E0C4';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (1 - frac) * Math.PI * 2);
        ctx.closePath();
        ctx.fill();

        // 十字線
        ctx.strokeStyle = '#712B13';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - r - 30, cy);
        ctx.lineTo(cx + r + 30, cy);
        ctx.moveTo(cx, cy - r - 30);
        ctx.lineTo(cx, cy + r + 30);
        ctx.stroke();

        // 兩個圓圈
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
        ctx.stroke();

        // 數字
        ctx.fillStyle = '#712B13';
        ctx.font = '160px ' + FONT;
        ctx.fillText(n, cx, cy + 8);
    } else {
        ctx.fillStyle = '#A32D2D';
        ctx.font = '120px ' + FONT;
        ctx.fillText('開拍！', cx, cy);
    }
}

function drawCut() {
    const cx = W / 2;
    const cy = (HUD_H + GROUND_Y) / 2;

    ctx.fillStyle = 'rgba(44, 44, 42, 0.35)';
    ctx.fillRect(FILM_W, HUD_H, W - FILM_W * 2, H - HUD_H);

    ctx.save();
    ctx.translate(cx, cy);    // 把座標原點移到畫面中間
    ctx.rotate(-0.2);         // 整個座標系統轉一點點，像蓋歪的章

    ctx.strokeStyle = '#A32D2D';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 130, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#A32D2D';
    ctx.font = '120px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('卡！', 0, 8);

    ctx.restore();
}

function drawScene() {
    // 地面的虛線
    ctx.strokeStyle = '#D3B98A';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);   // 畫 8、空 6
    ctx.beginPath();
    ctx.moveTo(FILM_W, GROUND_Y);
    ctx.lineTo(W - FILM_W, GROUND_Y);
    ctx.stroke();
    ctx.setLineDash([]);       // 記得改回實線！

    // 場記
    ctx.fillStyle = '#BA7517';
    ctx.font = '16px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('第 1 場　第 1 鏡　TAKE ' + take, FILM_W + 22, HUD_H + 12);
}

function drawVignette() {
    const cx = W / 2;
    const cy = H / 2;
    const gradient = ctx.createRadialGradient(
        cx, cy, H * 0.45,      // 內圈：圓心、半徑（這個範圍以內完全透明）
        cx, cy, W * 0.65       // 外圈：圓心、半徑（到這裡最暗）
    );
    gradient.addColorStop(0, 'rgba(113, 43, 19, 0)');      // 內圈：透明
    gradient.addColorStop(1, 'rgba(113, 43, 19, 0.22)');   // 外圈：淡淡的咖啡色

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
}

// 繪製掉落物及浣熊 (會移動的東西)
function draw() {
    // 背景
    ctx.fillStyle = '#FAEEDA';
    ctx.fillRect(0, 0, W, H);

    // 地面、場記（要在掉落物之前，才會被蓋在下面）
    drawScene();

    // 掉落物
    for (const item of items) {
        drawImgCentered(item.type.image, item.x, item.y, ITEM_SIZE);
    }

    // 浣熊
    const raccoonImg = getRaccoonImg();
    const w = player.size;
    const h = player.size * raccoonImg.height / raccoonImg.width;
    ctx.drawImage(raccoonImg, player.x - w / 2, player.y - h / 2, w, h);

    // 跳出來的分數
    ctx.font = '30px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of popups) {
        ctx.globalAlpha = Math.min(1, p.timer / 0.3);   // 最後 0.3 秒慢慢淡出
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // 暗角（要在資訊列之前）
    drawVignette();
}

// 依照 ITEM_TYPES 產生生存規則裡的圖片和分數
function renderRules() {
    const $good = $('#goodItems').empty();
    const $bad = $('#badItems').empty();

    for (const t of ITEM_TYPES) {
        let text, cls;
        if (t.damage) {
            text = '咖啡 −' + t.damage;
            cls = 'minus';
        } else if (t.score > 0) {
            text = '+' + t.score;
            cls = 'plus';
        } else {
            text = '−' + Math.abs(t.score);
            cls = 'minus';
        }

        const $it = $('<div class="it">');
        $('<img>').attr('src', t.image.src).appendTo($it);
        $('<span class="s">').addClass(cls).text(text).appendTo($it);

        // 加分的放第二條，其他的放第三條
        if (t.score > 0) $good.append($it);
        else $bad.append($it);
    }

    // 第四條：漏接扣幾分
    $('#missPenalty').text(Math.abs(MISS_PENALTY));

    // 第五條：有幾杯咖啡就放幾個咖啡杯
    const $cups = $('#cups').empty();
    for (let i = 0; i < MAX_LIVES; i++) {
        $('<img>').attr('src', caffeeImg.src).appendTo($cups);
    }
}

function renderCast(outOfCoffee) {
    const $list = $('#castList').empty();

    for (const t of ITEM_TYPES) {
        const n = catchCounts[t.name];

        // 這位老師這場總共讓你加減了多少
        let effect = '';
        if (n > 0) {
            if (t.damage) {
                effect = '咖啡 −' + (t.damage * n);
            } else {
                const total = t.score * n;
                effect = (total >= 0 ? '+' : '−') + Math.abs(total);
            }
        }

        const $row = $('<div class="cast-row">')
            .toggleClass('zero', n === 0)
            .toggleClass('killer', outOfCoffee && t === killer);

        $('<img>').attr('src', t.image.src).appendTo($row);

        $('<div class="cast-who">')
            .append($('<span>').text(t.name))
            .append($('<i>').text('飾'))
            .append($('<span>').text(t.title))
            .appendTo($row);

        $('<div class="cast-count">')
            .text('×' + n)
            .append($('<small>').text(effect))
            .appendTo($row);

        $('<div class="cast-story">').text(t.story).appendTo($row);

        $list.append($row);
    }
}

function showResult() {
    const records = loadRecords();
    const best = records.find(r => r.id === currentPlayer.id);   // 這個人的最佳紀錄
    const rank = lastResult.rank;
    const outOfCoffee = lives <= 0;

    // ---- 浣熊 ----
    let img;
    if (outOfCoffee) img = ENDING_IMGS.sleep;
    else if (rank === 1) img = ENDING_IMGS.first;
    else if (rank <= 10) img = ENDING_IMGS.cheer;
    else img = ENDING_IMGS.trash;
    $('#endingImg').attr('src', img);

    // ---- 印章 ----
    let label;
    if (rank <= 3) label = '領銜主演';
    else if (rank <= 10) label = '特別演出';
    else label = '臨時演員';

    $('#endingStamp')
        .text(label)
        .append($('<b>').text('No.' + rank))
        .toggleClass('gray', rank > 10);

    // ---- 中間那行字 ----
    const $msg = $('#endingMessage').empty();
    if (outOfCoffee && killer) {
        $msg.append('你被 ', $('<span class="killer">').text(killer.title), ' 擊倒了');
    } else if (rank > 10) {
        const gap = records[9].score - best.score + 1;
        $msg.text('距離特別演出還差 ' + gap + ' 分');
    } else if (!lastResult.isNewBest) {
        $msg.text('最佳紀錄 ' + best.score + ' 分，目前第 ' + rank + ' 名');
    } else if (rank === 1) {
        $msg.text('破紀錄！登上第一名');
    } else {
        $msg.text('榮登' + label + '第 ' + rank + ' 名');
    }

    // ---- 其他資料 ----
    $('#endingReason').text('— ' + endReason + ' —');
    $('#endingName').text(currentPlayer.name);
    $('#endingScore').text(score);
    renderCast(outOfCoffee);

    showScreen('result');

    // 一段時間沒動作就回到首頁
    clearTimeout(resultTimer);
    resultTimer = setTimeout(goTitle, RESULT_TIME);
}

// 繪製上方資訊欄 (固定的東西)
function drawHUD() {
    const midY = HUD_H / 2;

    // --- 底色和下緣的雙線 ---
    ctx.fillStyle = '#F5E0C4';
    ctx.fillRect(0, 0, W, HUD_H);

    ctx.strokeStyle = '#993C1D';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, HUD_H - 5);
    ctx.lineTo(W, HUD_H - 5);
    ctx.moveTo(0, HUD_H - 1);
    ctx.lineTo(W, HUD_H - 1);
    ctx.stroke();

    // --- 左：咖啡 ---
    for (let i = 0; i < MAX_LIVES; i++) {
        ctx.globalAlpha = i < lives ? 1 : 0.2;
        drawImgCentered(caffeeImg, FILM_W + 34 + i * 46, midY, 44);
    }
    ctx.globalAlpha = 1;

    // --- 中：彈幕 ---
    const area = getDanmakuArea();

    // 上下兩條線
    ctx.strokeStyle = '#993C1D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(area.left, midY - 29);
    ctx.lineTo(area.right, midY - 29);
    ctx.moveTo(area.left, midY + 29);
    ctx.lineTo(area.right, midY + 29);
    ctx.stroke();

    // 彈幕文字，只畫在範圍裡面
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.left, 0, area.right - area.left, HUD_H);
    ctx.clip();

    ctx.fillStyle = '#712B13';
    ctx.font = '24px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const d of danmakus) {
        ctx.fillText(d.text, d.x, DANMAKU_LANES[d.lane]);
    }
    ctx.restore();

    // --- 右：時間｜分數（從最右邊往左排）---
    let x = W - FILM_W - 24;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    // 「分」
    ctx.fillStyle = '#A32D2D';
    ctx.font = '20px ' + FONT;
    ctx.fillText('分', x, midY + 4);
    x -= ctx.measureText('分').width + 8;

    // 分數的數字
    ctx.font = '36px ' + FONT;
    ctx.fillText(score, x, midY);
    x -= ctx.measureText(String(score)).width + 20;

    // 分隔線
    ctx.strokeStyle = '#D3B98A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, midY - 17);
    ctx.lineTo(x, midY + 17);
    ctx.stroke();
    x -= 20;

    // 倒數計時（剩 10 秒變紅色）
    ctx.fillStyle = timeLeft <= 10 ? '#A32D2D' : '#993C1D';
    ctx.font = '28px ' + FONT;
    ctx.fillText('⏱ ' + Math.ceil(timeLeft), x, midY);
}

// 讀出所有紀錄；沒有資料或資料壞掉，就回傳空陣列
function loadRecords() {
    try {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(data) ? data : [];
    } catch (e) {
        return [];
    }
}

// 把所有紀錄存回去
function saveRecords(records) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (e) {
        console.log('排行榜儲存失敗');
    }
}

// 存入這次的成績；回傳 { rank: 目前名次, isNewBest: 是否刷新自己的最高分 }
function submitScore(player, score) {
    const records = loadRecords();
    const old = records.find(r => r.id === player.id);
    let isNewBest = false;

    if (!old) {
        // 第一次玩：新增一筆
        records.push({ id: player.id, name: player.name, score: score, time: Date.now() });
        isNewBest = true;
    } else if (score > old.score) {
        // 玩過了，而且這次比較高：更新
        old.score = score;
        old.name = player.name;
        old.time = Date.now();
        isNewBest = true;
    }
    // 玩過但這次比較低：什麼都不做
    
    // 分數高的排前面；同分的話，比較早達到的排前面
    records.sort((a, b) => b.score - a.score || a.time - b.time);
    saveRecords(records);
    
    const rank = records.findIndex(r => r.id === player.id) + 1;
    return { rank: rank, isNewBest: isNewBest };
}

// 遮住中間姓名
function maskName(name) {
    if (name.length <= 1) return name;
    if (name.length === 2) return name[0] + '○';
    return name[0] + '○'.repeat(name.length - 2) + name[name.length - 1];
}

// 畫出排行榜；records 是依分數排好的陣列，例如 [{ name: '陳○廷', score: 820 }, ...]
function renderLeaderboard(records) {
    const $lead = $('#leadStars').empty();
    const $sub = $('#subStars').empty();

    for (let i = 0; i < 10; i++) {
        const r = records[i];                       // 這個名次沒有人的話會是 undefined
        const name = r ? r.name : '虛位以待';

        if (i < 3) {
            // 前三名：領銜主演
            const $box = $('<div>');
            $('<span class="rank">').text('第' + '一二三'[i] + '名').appendTo($box);
            $('<div class="nm">').text(name).toggleClass('empty', !r).toggleClass('long', name.length > 3).appendTo($box);   // 超過 3 個字，字縮小一點
            $('<div class="sc">').text(r ? r.score + ' 分' : '').appendTo($box);
            $lead.append($box);
        } else {
            // 第 4～10 名：特別演出
            const $row = $('<span>').toggleClass('empty', !r);
            $('<span>').text((i + 1) + '　' + name).appendTo($row);
            $('<i>').text(r ? r.score : '').appendTo($row);
            $sub.append($row);
        }
    }
}

// 遊戲結束 → 更改狀態
function gameOver(reason) {
    gameState = 'cut';
    endReason = reason;
    lastResult = submitScore(currentPlayer, score);
    cutTimer = CUT_TIME;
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
    popups.length = 0;
    gameState = 'countdown';
    countdown = COUNTDOWN_TIME;
    setFace('normal');
    for (const t of ITEM_TYPES) catchCounts[t.name] = 0;
    killer = null;
}

function goTitle() {
    clearTimeout(resultTimer);
    gameState = 'title';
    renderLeaderboard(loadRecords());
    showScreen('title');
}

function playAgain() {
    take++;
    clearTimeout(resultTimer);
    showScreen(null);
    resetGame();
}

$('#playAgain').on('click', playAgain);

$('#nextPlayer').on('click', goTitle);

// 按「前往售票口」
$('#toTicket').on('click', function() {
    goRegister();
});

// 購票入場：檢查資料，沒問題就開始遊戲
$('#buyTicket').on('click', function() {
    const name = $('#playerName').val().trim();
    const id = $('#playerId').val().trim().toUpperCase();

    if (name === '') {
        $('#registerError').text('請填寫姓名');
        return;
    }
    if (!ID_PATTERN.test(id)) {
        $('#registerError').text('學號格式不對，例如 A11520701');
        return;
    }

    currentPlayer = { name: name, id: id };
    showScreen(null);
    resetGame();
});

// 返回海報
$('#backToTitle').on('click', function() {
    goTitle();
});

// 在輸入框按 Enter 也能送出（注音選字時的 Enter 不算）
$('#playerName, #playerId').on('keydown', function(e) {
    if (e.key === 'Enter' && !e.originalEvent.isComposing) {
        $('#buyTicket').click();
    }
});

// 重新輸入時，把錯誤訊息清掉
$('#playerName, #playerId').on('input', function() {
    $('#registerError').text('');
});

// 改變視窗大小時重設尺寸
$(window).on('resize', function() {
    resize();
});

// 按下按鍵
$(document).on('keydown', function(e) {
    keys[e.code] = true;

    // 空白鍵 → 重啟遊戲
    if (e.code === 'Space' && gameState === 'over') playAgain();

    if (e.code === 'Escape' && gameState === 'over') goTitle();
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
    if (gameState === 'countdown') drawCountdown();
    if (gameState === 'cut') drawCut();
    drawFilmStrips();

    requestAnimationFrame(loop);
}

// document ready
$(function() {
    resize();
    player.x = W / 2;

    // 收集遊戲裡會出現的文字
    let text = '浣熊生存危機咖啡續命口頭禪時間到了咖啡喝完分數按空白鍵再玩一次SCORE0123456789:：「」';
    for (const t of ITEM_TYPES) {
        text += t.name + t.title + t.story + t.phrases.join('');
    }

    document.fonts.load('24px "Naikai"', text)
    .catch(function() {
        console.log('字體載入失敗，改用備用字體');
    })
    .finally(function() {
        renderRules();
        goTitle();
        lastTime = performance.now();
        requestAnimationFrame(loop);
    });
});
