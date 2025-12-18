/**
 * シューティングゲーム (STG)
 * TypeScript implementation using src/libs
 */

import "./style.css";

// 画像アセット
import bgImage from "./assets/image/bg.png";
import spaceshipImage from "./assets/image/spaceship.png";
import missileImage from "./assets/image/missile.png";
import explodeImage from "./assets/image/explode.png";
import enemy0Image from "./assets/image/enemy0.png";
import enemy1Image from "./assets/image/enemy1.png";
import enemy2Image from "./assets/image/enemy2.png";
import enemy3Image from "./assets/image/enemy3.png";
import enemy4Image from "./assets/image/enemy4.png";
import item0Image from "./assets/image/item0.png";
import item1Image from "./assets/image/item1.png";
import item2Image from "./assets/image/item2.png";
import laserImage from "./assets/image/laser.png";
import titleImage from "./assets/image/title_ss.png";

// サウンドアセット
import bgmSound from "./assets/sound/bgm.m4a";

import {
  canvasSize,
  colorRGB,
  createContext,
  drawImg,
  drawImgC,
  drawImgTS,
  fRect,
  fText,
  type GameContext,
  getDis,
  int,
  line,
  lineW,
  loadImg,
  loadSound,
  playBgm,
  rnd,
  startGame,
  stopBgm,
} from "./libs";

// ========== 定数 ==========
const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 720;
const FPS = 30;

// 画像番号
const IMG_BG = 0;
const IMG_SPACESHIP = 1;
const IMG_MISSILE = 2;
const IMG_EXPLODE = 3;
const IMG_ENEMY0 = 4;
const IMG_ENEMY1 = 5;
const IMG_ENEMY2 = 6;
const IMG_ENEMY3 = 7;
const IMG_ENEMY4 = 8;
const IMG_ITEM0 = 9;
const IMG_ITEM1 = 10;
const IMG_ITEM2 = 11;
const IMG_LASER = 12;
const IMG_TITLE = 13;

// キーコード
const K_SPACE = 32;
const K_LEFT = 37;
const K_UP = 38;
const K_RIGHT = 39;
const K_DOWN = 40;
const K_A = 65;

// ========== ゲーム状態変数 ==========
let idx = 0; // ゲームの進行状態 (0: タイトル, 1: ゲーム中, 2: ゲームオーバー)
let tmr = 0; // タイマー

let score = 0; // スコア
let hisco = 10000; // ハイスコア
let stage = 0; // ステージ数

// ========== 背景 ==========
let bgX = 0;

function drawBG(ctx: GameContext, spd: number): void {
  bgX = (bgX + spd) % CANVAS_WIDTH;
  drawImg(ctx, IMG_BG, -bgX, 0);
  drawImg(ctx, IMG_BG, CANVAS_WIDTH - bgX, 0);

  const hy0 = 580; // 地面の地平線のY座標
  let hy = hy0;
  const ofsx = bgX % 40; // 縦のラインを移動させるオフセット値

  lineW(ctx, 2);
  // 縦のライン
  for (let i = 1; i <= 30; i++) {
    const tx = i * 40 - ofsx;
    const bx = i * 240 - ofsx * 6 - 3000;
    line(ctx, tx, hy0, bx, CANVAS_HEIGHT, "silver");
  }
  // 横のライン
  hy = hy0;
  for (let i = 1; i < 12; i++) {
    lineW(ctx, 1 + int(i / 3));
    line(ctx, 0, hy, CANVAS_WIDTH, hy, "gray");
    hy = hy + i * 2;
  }
}

// ========== 自機の管理 ==========
let ssX = 0;
let ssY = 0;
let automa = 0; // 弾の自動発射
let energy = 0; // エネルギー
let muteki = 0; // 無敵状態
let weapon = 0; // 武器のパワーアップ
let laser = 0; // レーザーの使用回数

function initSShip(): void {
  ssX = 400;
  ssY = 360;
  energy = 10;
  muteki = 0;
  weapon = 0;
  laser = 0;
}

function moveSShip(ctx: GameContext): void {
  // キー操作
  if (ctx.input.key[K_LEFT] > 0 && ssX > 60) ssX -= 20;
  if (ctx.input.key[K_RIGHT] > 0 && ssX < 1000) ssX += 20;
  if (ctx.input.key[K_UP] > 0 && ssY > 40) ssY -= 20;
  if (ctx.input.key[K_DOWN] > 0 && ssY < 680) ssY += 20;

  // Aキーで自動発射切り替え
  if (ctx.input.key[K_A] === 1) {
    ctx.input.key[K_A]++;
    automa = 1 - automa;
  }

  // 弾の発射
  if (automa === 0 && ctx.input.key[K_SPACE] === 1) {
    ctx.input.key[K_SPACE]++;
    setWeapon();
  }
  if (automa === 1 && tmr % 8 === 0) {
    setWeapon();
  }

  // 自動発射ボタン表示
  const col = automa === 1 ? "white" : "black";
  fRect(ctx, 900, 20, 280, 60, "blue");
  fText(ctx, "[A]uto Missile", 1040, 50, 36, col);

  // タップ操作
  if (ctx.input.tapC > 0) {
    if (900 < ctx.input.tapX && ctx.input.tapX < 1180 && 20 < ctx.input.tapY && ctx.input.tapY < 80) {
      ctx.input.tapC = 0;
      automa = 1 - automa;
    } else {
      ssX = ssX + int((ctx.input.tapX - ssX) / 6);
      ssY = ssY + int((ctx.input.tapY - ssY) / 6);
    }
  }

  // 自機の描画
  if (muteki % 2 === 0) {
    drawImgC(ctx, IMG_SPACESHIP, ssX, ssY);
  }
  if (muteki > 0) muteki--;
}

function setWeapon(): void {
  let n = weapon;
  if (n > 8) n = 8;
  for (let i = 0; i <= n; i++) {
    setMissile(ssX + 40, ssY - n * 6 + i * 12, 40, int((i - n / 2) * 2));
  }
}

// ========== 自機が撃つ弾の管理 ==========
const MSL_MAX = 100;
const mslX: number[] = new Array(MSL_MAX);
const mslY: number[] = new Array(MSL_MAX);
const mslXp: number[] = new Array(MSL_MAX);
const mslYp: number[] = new Array(MSL_MAX);
const mslF: boolean[] = new Array(MSL_MAX);
const mslImg: number[] = new Array(MSL_MAX);
let mslNum = 0;

function initMissile(): void {
  for (let i = 0; i < MSL_MAX; i++) mslF[i] = false;
  mslNum = 0;
}

function setMissile(x: number, y: number, xp: number, yp: number): void {
  mslX[mslNum] = x;
  mslY[mslNum] = y;
  mslXp[mslNum] = xp;
  mslYp[mslNum] = yp;
  mslF[mslNum] = true;
  mslImg[mslNum] = IMG_MISSILE;
  if (laser > 0) {
    laser--;
    mslImg[mslNum] = IMG_LASER;
  }
  mslNum = (mslNum + 1) % MSL_MAX;
}

function moveMissile(ctx: GameContext): void {
  for (let i = 0; i < MSL_MAX; i++) {
    if (mslF[i]) {
      mslX[i] = mslX[i] + mslXp[i];
      mslY[i] = mslY[i] + mslYp[i];
      drawImgC(ctx, mslImg[i], mslX[i], mslY[i]);
      if (mslX[i] > CANVAS_WIDTH) mslF[i] = false;
    }
  }
}

// ========== 物体の管理（敵機、敵の弾、アイテム） ==========
const OBJ_MAX = 100;
const objType: number[] = new Array(OBJ_MAX); // 0=敵の弾, 1=敵機, 2=アイテム
const objImg: number[] = new Array(OBJ_MAX);
const objX: number[] = new Array(OBJ_MAX);
const objY: number[] = new Array(OBJ_MAX);
const objXp: number[] = new Array(OBJ_MAX);
const objYp: number[] = new Array(OBJ_MAX);
const objLife: number[] = new Array(OBJ_MAX);
const objF: boolean[] = new Array(OBJ_MAX);
let objNum = 0;

function initObject(): void {
  for (let i = 0; i < OBJ_MAX; i++) objF[i] = false;
  objNum = 0;
}

function setObject(typ: number, png: number, x: number, y: number, xp: number, yp: number, lif: number): void {
  objType[objNum] = typ;
  objImg[objNum] = png;
  objX[objNum] = x;
  objY[objNum] = y;
  objXp[objNum] = xp;
  objYp[objNum] = yp;
  objLife[objNum] = lif;
  objF[objNum] = true;
  objNum = (objNum + 1) % OBJ_MAX;
}

function moveObject(ctx: GameContext): void {
  for (let i = 0; i < OBJ_MAX; i++) {
    if (objF[i]) {
      objX[i] = objX[i] + objXp[i];
      objY[i] = objY[i] + objYp[i];

      // 敵2の特殊な動き
      if (objImg[i] === IMG_ENEMY2) {
        if (objY[i] < 60) objYp[i] = 8;
        if (objY[i] > 660) objYp[i] = -8;
      }

      // 敵3の特殊な動き
      if (objImg[i] === IMG_ENEMY3) {
        if (objXp[i] < 0) {
          objXp[i] = int(objXp[i] * 0.95);
          if (objXp[i] === 0) {
            setObject(0, IMG_ENEMY0, objX[i], objY[i], -20, 0, 0); // 弾を撃つ
            objXp[i] = 20;
          }
        }
      }

      // 物体の表示
      drawImgC(ctx, objImg[i], objX[i], objY[i]);

      // 自機が撃った弾とヒットチェック
      if (objType[i] === 1) {
        // 敵機
        const imgW = ctx.image.images[objImg[i]]?.width || 0;
        const imgH = ctx.image.images[objImg[i]]?.height || 0;
        const r = 12 + (imgW + imgH) / 4;

        for (let n = 0; n < MSL_MAX; n++) {
          if (mslF[n]) {
            if (getDis(objX[i], objY[i], mslX[n], mslY[n]) < r) {
              if (mslImg[n] === IMG_MISSILE) mslF[n] = false; // 通常弾と貫通弾の違い
              objLife[i]--;
              if (objLife[i] === 0) {
                objF[i] = false;
                score = score + 100;
                if (score > hisco) hisco = score;
                setEffect(objX[i], objY[i], 9);
              } else {
                setEffect(objX[i], objY[i], 3);
              }
            }
          }
        }
      }

      // 自機とのヒットチェック
      if (idx === 1) {
        // ゲーム中のみ
        const imgW = ctx.image.images[objImg[i]]?.width || 0;
        const imgH = ctx.image.images[objImg[i]]?.height || 0;
        const r = 30 + (imgW + imgH) / 4;

        if (getDis(objX[i], objY[i], ssX, ssY) < r) {
          if (objType[i] <= 1 && muteki === 0) {
            // 敵の弾と敵機
            objF[i] = false;
            setEffect(objX[i], objY[i], 9);
            energy--;
            muteki = 30;
            if (energy === 0) {
              // エネルギー0でゲームオーバーへ
              idx = 2;
              tmr = 0;
              stopBgm(ctx);
            }
          }
          if (objType[i] === 2) {
            // アイテム
            objF[i] = false;
            if (objImg[i] === IMG_ITEM0 && energy < 10) energy++;
            if (objImg[i] === IMG_ITEM1) weapon++;
            if (objImg[i] === IMG_ITEM2) laser = laser + 100;
          }
        }
      }

      // 画面外に出たら消す
      if (objX[i] < -100 || objX[i] > 1300 || objY[i] < -100 || objY[i] > 820) {
        objF[i] = false;
      }
    }
  }
}

// ========== エフェクト（爆発演出）の管理 ==========
const EFCT_MAX = 100;
const efctX: number[] = new Array(EFCT_MAX);
const efctY: number[] = new Array(EFCT_MAX);
const efctN: number[] = new Array(EFCT_MAX);
let efctNum = 0;

function initEffect(): void {
  for (let i = 0; i < EFCT_MAX; i++) efctN[i] = 0;
  efctNum = 0;
}

function setEffect(x: number, y: number, n: number): void {
  efctX[efctNum] = x;
  efctY[efctNum] = y;
  efctN[efctNum] = n;
  efctNum = (efctNum + 1) % EFCT_MAX;
}

function drawEffect(ctx: GameContext): void {
  for (let i = 0; i < EFCT_MAX; i++) {
    if (efctN[i] > 0) {
      drawImgTS(ctx, IMG_EXPLODE, (9 - efctN[i]) * 128, 0, 128, 128, efctX[i] - 64, efctY[i] - 64, 128, 128);
      efctN[i]--;
    }
  }
}

// ========== 敵をセットする ==========
function setEnemy(): void {
  const sec = int(tmr / FPS); // 経過秒数

  if (4 <= sec && sec < 10) {
    if (tmr % 20 === 0) setObject(1, IMG_ENEMY1, 1300, 60 + rnd(600), -16, 0, 1 * stage); // 敵機1
  }
  if (14 <= sec && sec < 20) {
    if (tmr % 20 === 0) setObject(1, IMG_ENEMY2, 1300, 60 + rnd(600), -12, 8, 3 * stage); // 敵機2
  }
  if (24 <= sec && sec < 30) {
    if (tmr % 20 === 0) setObject(1, IMG_ENEMY3, 1300, 360 + rnd(300), -48, -10, 5 * stage); // 敵機3
  }
  if (34 <= sec && sec < 50) {
    if (tmr % 60 === 0) setObject(1, IMG_ENEMY4, 1300, rnd(CANVAS_HEIGHT - 192), -6, 0, 0); // 障害物
  }
  if (54 <= sec && sec < 70) {
    if (tmr % 20 === 0) {
      setObject(1, IMG_ENEMY1, 1300, 60 + rnd(300), -16, 4, 1 * stage); // 敵機1
      setObject(1, IMG_ENEMY1, 1300, 360 + rnd(300), -16, -4, 1 * stage); // 敵機1
    }
  }
  if (74 <= sec && sec < 90) {
    if (tmr % 20 === 0) setObject(1, IMG_ENEMY2, 1300, 60 + rnd(600), -12, 8, 3 * stage); // 敵機2
    if (tmr % 45 === 0) setObject(1, IMG_ENEMY4, 1300, rnd(CANVAS_HEIGHT - 192), -8, 0, 0); // 障害物
  }
  if (94 <= sec && sec < 110) {
    if (tmr % 10 === 0) setObject(1, IMG_ENEMY1, 1300, 360, -24, rnd(11) - 5, 1 * stage); // 敵機1
    if (tmr % 20 === 0) setObject(1, IMG_ENEMY3, 1300, rnd(300), -56, 4 + rnd(12), 5 * stage); // 敵機3
  }
}

// ========== アイテムをセットする ==========
function setItem(): void {
  if (tmr % 900 === 0) setObject(2, IMG_ITEM0, 1300, 60 + rnd(600), -10, 0, 0); // Energy
  if (tmr % 900 === 300) setObject(2, IMG_ITEM1, 1300, 60 + rnd(600), -10, 0, 0); // Missile
  if (tmr % 900 === 600) setObject(2, IMG_ITEM2, 1300, 60 + rnd(600), -10, 0, 0); // Laser
}

// ========== 起動時の処理 ==========
function setup(ctx: GameContext): void {
  canvasSize(ctx, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 画像読み込み
  loadImg(ctx, IMG_BG, bgImage);
  loadImg(ctx, IMG_SPACESHIP, spaceshipImage);
  loadImg(ctx, IMG_MISSILE, missileImage);
  loadImg(ctx, IMG_EXPLODE, explodeImage);
  loadImg(ctx, IMG_ENEMY0, enemy0Image);
  loadImg(ctx, IMG_ENEMY1, enemy1Image);
  loadImg(ctx, IMG_ENEMY2, enemy2Image);
  loadImg(ctx, IMG_ENEMY3, enemy3Image);
  loadImg(ctx, IMG_ENEMY4, enemy4Image);
  loadImg(ctx, IMG_ITEM0, item0Image);
  loadImg(ctx, IMG_ITEM1, item1Image);
  loadImg(ctx, IMG_ITEM2, item2Image);
  loadImg(ctx, IMG_LASER, laserImage);
  loadImg(ctx, IMG_TITLE, titleImage);

  // サウンド読み込み
  loadSound(ctx, 0, bgmSound);

  // 初期化
  initSShip();
  initMissile();
  initObject();
  initEffect();
}

// ========== メインループ ==========
function mainloop(ctx: GameContext): void {
  tmr++;
  drawBG(ctx, 1);

  switch (idx) {
    case 0: // タイトル画面
      drawImg(ctx, IMG_TITLE, 200, 200);
      if (tmr % 40 < 20) {
        fText(ctx, "Press [SPC] or Click to start.", 600, 540, 40, "cyan");
      }
      if (ctx.input.key[K_SPACE] > 0 || ctx.input.tapC > 0) {
        initSShip();
        initObject();
        initEffect();
        score = 0;
        stage = 1;
        idx = 1;
        tmr = 0;
        playBgm(ctx, 0);
      }
      break;

    case 1: // ゲーム中
      setEnemy();
      setItem();
      moveSShip(ctx);
      moveMissile(ctx);
      moveObject(ctx);
      drawEffect(ctx);

      // エネルギーバー表示
      for (let i = 0; i < 10; i++) {
        fRect(ctx, 20 + i * 30, 660, 20, 40, "#c00000");
      }
      for (let i = 0; i < energy; i++) {
        fRect(ctx, 20 + i * 30, 660, 20, 40, colorRGB(160 - 16 * i, 240 - 12 * i, 24 * i));
      }

      // ステージ表示
      if (tmr < FPS * 4) {
        fText(ctx, `STAGE ${stage}`, 600, 300, 50, "cyan");
      }
      if (FPS * 114 < tmr && tmr < FPS * 118) {
        fText(ctx, "STAGE CLEAR", 600, 300, 50, "cyan");
      }
      if (tmr === FPS * 120) {
        stage++;
        tmr = 0;
      }
      break;

    case 2: // ゲームオーバー
      if (tmr < FPS * 2 && tmr % 5 === 1) {
        setEffect(ssX + rnd(120) - 60, ssY + rnd(80) - 40, 9);
      }
      moveMissile(ctx);
      moveObject(ctx);
      drawEffect(ctx);
      fText(ctx, "GAME OVER", 600, 300, 50, "red");
      if (tmr > FPS * 5) idx = 0;
      break;
  }

  // スコア表示
  fText(ctx, `SCORE ${score}`, 200, 50, 40, "white");
  fText(ctx, `HISCORE ${hisco}`, 600, 50, 40, "yellow");
}

// ========== ゲーム開始 ==========
const gameContext = createContext({
  canvasId: "canvas",
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  fps: FPS,
  soundOn: true,
  debug: false,
});

if (gameContext) {
  startGame(gameContext, setup, mainloop);
}
