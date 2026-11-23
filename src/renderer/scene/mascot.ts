import { Container, Sprite, Text } from 'pixi.js';
import { TEX } from '../art/textures';
import { FONT } from './symbols';

type Eyes = 'open' | 'wink' | 'closed' | 'wide' | 'happy';
type Mouth = 'smile' | 'laugh' | 'gasp' | 'sleep';
type Mood = 'idle' | 'cheer' | 'dance' | 'wink' | 'gasp' | 'sleep';

/** King Mike: a part-based puppet animated procedurally. */
export class Mascot extends Container {
  rig = new Container();
  throne = new Sprite(TEX.m_throne);
  body = new Sprite(TEX.m_body);
  armL = new Sprite(TEX.m_armL);
  armR = new Sprite(TEX.m_armR);
  head = new Container();
  headBase = new Sprite(TEX.m_head);
  mouth = new Sprite(TEX.m_mouth_smile);
  beard = new Sprite(TEX.m_beard);
  eyes = new Sprite(TEX.m_eyes_open);
  crown = new Sprite(TEX.m_crown);
  zzz: Text[] = [];
  mood: Mood = 'idle';
  moodT = 0;
  moodDur = 0;
  t = 0;
  idleMs = 0;
  blinkT = 2500;
  feast = false;

  constructor() {
    super();
    // all parts share a 400x520 canvas; pivots in that space
    this.addChild(this.throne, this.rig);
    this.rig.pivot.set(200, 500);
    this.rig.position.set(200, 500);
    for (const s of [this.armL, this.armR]) s.anchor.set(0);
    this.armL.pivot.set(135, 300); this.armL.position.set(135, 300);
    this.armR.pivot.set(265, 300); this.armR.position.set(265, 300);
    this.head.pivot.set(200, 260); this.head.position.set(200, 260);
    this.head.addChild(this.headBase, this.mouth, this.beard, this.eyes, this.crown);
    this.rig.addChild(this.body, this.armL, this.armR, this.head);
    for (let i = 0; i < 3; i++) {
      const z = new Text({ text: 'z', style: { fontFamily: FONT, fontSize: 40 + i * 12, fontWeight: 'bold', fill: '#ffffff', stroke: { color: '#3b1d0e', width: 6 } } });
      z.visible = false;
      this.zzz.push(z);
      this.addChild(z);
    }
  }

  setFeast(on: boolean) {
    this.feast = on;
    this.body.texture = on ? TEX.m_bodyFeast : TEX.m_body;
    this.armL.texture = on ? TEX.m_armLFeast : TEX.m_armL;
    this.armR.texture = on ? TEX.m_armRFeast : TEX.m_armR;
    this.crown.texture = on ? TEX.m_crownFeast : TEX.m_crown;
  }

  private face(e: Eyes, m: Mouth) {
    this.eyes.texture = TEX['m_eyes_' + e];
    this.mouth.texture = TEX['m_mouth_' + m];
  }

  react(mood: Mood, dur = 1800) {
    if (mood !== 'sleep') this.idleMs = 0;
    this.mood = mood;
    this.moodT = 0;
    this.moodDur = dur;
    for (const z of this.zzz) z.visible = mood === 'sleep';
  }
  cheer(d = 1800) { this.react('cheer', d); }
  dance(d = 4000) { this.react('dance', d); }
  wink(d = 1500) { this.react('wink', d); }
  gasp(d = 1400) { this.react('gasp', d); }
  poke() { this.idleMs = 0; if (this.mood === 'sleep') this.react('idle', 0); }

  update(dt: number) {
    this.t += dt;
    this.moodT += dt;
    this.idleMs += dt;
    if (this.mood !== 'idle' && this.mood !== 'sleep' && this.moodT > this.moodDur) this.react('idle', 0);
    if (this.mood === 'idle' && this.idleMs > 25000) this.react('sleep', Infinity);

    const t = this.t / 1000;
    let bodyRot = 0, bodyY = 0, headRot = Math.sin(t * 1.3) * 0.03, armL = 0, armR = 0, squash = 1 + Math.sin(t * 2.2) * 0.012;
    switch (this.mood) {
      case 'idle': {
        this.blinkT -= dt;
        if (this.blinkT < 0) { this.face('closed', 'smile'); if (this.blinkT < -130) { this.blinkT = 2200 + Math.random() * 3000; } }
        else this.face('open', 'smile');
        armL = Math.sin(t * 1.5) * 0.05; armR = -Math.sin(t * 1.5) * 0.05;
        break;
      }
      case 'cheer': {
        this.face('happy', 'laugh');
        const k = Math.min(1, this.moodT / 200);
        armL = 1.9 * k + Math.sin(t * 14) * 0.15; armR = -1.9 * k - Math.sin(t * 14) * 0.15;
        bodyY = -Math.abs(Math.sin(t * 9)) * 16;
        break;
      }
      case 'dance': {
        this.face(Math.sin(t * 4) > 0 ? 'happy' : 'wink', 'laugh');
        bodyRot = Math.sin(t * 8) * 0.12;
        bodyY = -Math.abs(Math.sin(t * 8)) * 26;
        headRot = Math.sin(t * 8 + 1) * 0.15;
        armL = 1.2 + Math.sin(t * 8) * 0.9; armR = -1.2 + Math.sin(t * 8) * 0.9;
        squash = 1 + Math.sin(t * 16) * 0.04;
        break;
      }
      case 'wink': {
        this.face('wink', 'smile');
        headRot = 0.12 * Math.min(1, this.moodT / 150);
        armR = -0.6 * Math.min(1, this.moodT / 200);
        break;
      }
      case 'gasp': {
        this.face('wide', 'gasp');
        const k = Math.min(1, this.moodT / 120);
        bodyY = -10 * k; headRot = -0.08 * k;
        armL = 1.0 * k; armR = -1.0 * k;
        squash = 1.04;
        break;
      }
      case 'sleep': {
        this.face('closed', 'sleep');
        headRot = 0.18 + Math.sin(t * 0.9) * 0.03;
        squash = 1 + Math.sin(t * 0.9) * 0.025;
        this.zzz.forEach((z, i) => {
          const p = ((t * 0.35 + i / 3) % 1);
          z.position.set(290 + p * 70 + Math.sin(p * 8) * 8, 120 - p * 110);
          z.alpha = Math.sin(p * Math.PI);
        });
        break;
      }
    }
    this.rig.rotation = bodyRot;
    this.rig.position.y = 500 + bodyY;
    this.rig.scale.set(1 / squash, squash);
    this.head.rotation = headRot;
    this.armL.rotation = armL;
    this.armR.rotation = armR;
  }
}
