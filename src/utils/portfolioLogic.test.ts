import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseColor,
  snapLatticeCells,
  getPreloaderSchedule,
  getDieFaceSpecs,
  computeTrackerConfidence,
  computeDieScrollTransform,
  stepSketchIndex,
  computePspScrollChoreography,
  computeLaptopDivePose,
  computeHeroInnerFit,
  computeTransitionPlaybackRate,
  computeContactsChoreography,
  computeCreativeStarRoll,
  LIQUID_REVEAL_PARAMS,
  clientToNdc,
  createLiquidTrailState,
  recordLiquidPointerMove,
  stepLiquidTrailFrame,
  GREETINGS,
  SKETCH_WORKS,
} from './portfolioLogic';

test('parseColor parses hex, rgb, hsl, and css var fallback correctly', () => {
  assert.deepEqual(parseColor('#ffffff', [0, 0, 0, 1]), [1, 1, 1, 1]);
  assert.deepEqual(parseColor('#000', [1, 1, 1, 1]), [0, 0, 0, 1]);
  assert.deepEqual(parseColor('rgba(255, 0, 0, 0.5)', [0, 0, 0, 1]), [1, 0, 0, 0.5]);
  assert.deepEqual(parseColor('var(--accent, #00ff00)', [0, 0, 0, 1]), [0, 1, 0, 1]);
  assert.deepEqual(parseColor('invalid', [0.2, 0.3, 0.4, 1]), [0.2, 0.3, 0.4, 1]);
});

test('snapLatticeCells returns 3 nearest non-containing lattice cells', () => {
  const cells = snapLatticeCells(0.5, 0.5, 0.27, 0.27 * 0.6, 3);
  assert.equal(cells.length, 3);
  for (const c of cells) {
    assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y));
    assert.ok(Math.hypot(c.x - 0.5, c.y - 0.5) > 0.05);
  }
});

test('getPreloaderSchedule produces ordered greeting events and curtain lift timing', () => {
  const schedule = getPreloaderSchedule(GREETINGS, 240);
  assert.equal(schedule.greetingEvents.length, GREETINGS.length);
  assert.equal(schedule.greetingEvents[0].word, 'H E L L O');
  assert.equal(schedule.greetingEvents[0].showAtMs, 0);
  assert.ok(schedule.liftCurtainAtMs > schedule.greetingEvents[GREETINGS.length - 1].showAtMs);
  assert.ok(schedule.completeAtMs > schedule.liftCurtainAtMs);
});

test('getDieFaceSpecs defines 6 faces with 21 total pips and opposite faces summing to 7', () => {
  const faces = getDieFaceSpecs();
  assert.equal(faces.length, 6);
  const totalPips = faces.reduce((acc, f) => acc + f.coords.length, 0);
  assert.equal(totalPips, 21);

  const byNormal = (nx: number, ny: number, nz: number) =>
    faces.find((f) => f.normal[0] === nx && f.normal[1] === ny && f.normal[2] === nz)!;

  assert.equal(byNormal(0, 0, 1).faceValue + byNormal(0, 0, -1).faceValue, 7);
  assert.equal(byNormal(0, 1, 0).faceValue + byNormal(0, -1, 0).faceValue, 7);
  assert.equal(byNormal(1, 0, 0).faceValue + byNormal(-1, 0, 0).faceValue, 7);
});

test('computeTrackerConfidence stays within bounded 3-decimal range', () => {
  const val = Number(computeTrackerConfidence(1.23, 4.56));
  assert.ok(val >= 0.98 && val <= 0.999);
});

test('computeDieScrollTransform rolls die left and exits screen on scroll', () => {
  const start = computeDieScrollTransform(0, 900, 7.5);
  assert.equal(start.progress, 0);
  assert.equal(start.offsetX, 0);
  assert.equal(start.rollRotZ, 0);
  assert.equal(start.hudOpacity, 1);

  const mid = computeDieScrollTransform(324, 900, 7.5);
  assert.ok(mid.progress > 0 && mid.progress < 1);
  assert.ok(mid.offsetX < 0);
  assert.ok(mid.rollRotZ > 0);
  assert.equal(mid.hudOpacity, 0);

  const end = computeDieScrollTransform(800, 900, 7.5);
  assert.equal(end.progress, 1);
  assert.equal(end.offsetX, -7.5);
  assert.equal(end.hudOpacity, 0);
});

test('stepSketchIndex cycles wrap-around for up, down, left, right', () => {
  assert.equal(SKETCH_WORKS.length, 5);
  assert.equal(stepSketchIndex(0, 'right'), 1);
  assert.equal(stepSketchIndex(0, 'down'), 1);
  assert.equal(stepSketchIndex(0, 'left'), 4);
  assert.equal(stepSketchIndex(0, 'up'), 4);
  assert.equal(stepSketchIndex(4, 'right'), 0);
});

test('computePspScrollChoreography moves PSP right->center->left and About Me left->center->right', () => {
  const vh = 900;
  const h = 2160; // 2.4 * vh

  const pre = computePspScrollChoreography(950, h, vh);
  assert.equal(pre.phase, 'pre');
  assert.equal(pre.pspNormX, 1);
  assert.equal(pre.aboutMeNormX, -1);
  assert.equal(pre.aboutMeOpacity, 0);

  const entering = computePspScrollChoreography(400, h, vh);
  assert.equal(entering.phase, 'enter');
  assert.ok(entering.pspNormX > 0 && entering.pspNormX < 1);
  assert.ok(entering.aboutMeNormX < 0 && entering.aboutMeNormX > -1);

  const centered = computePspScrollChoreography(-200, h, vh);
  assert.equal(centered.phase, 'center');
  assert.equal(centered.pspNormX, 0);
  assert.equal(centered.aboutMeNormX, 0);
  assert.equal(centered.aboutMeOpacity, 1);
  assert.equal(centered.isInteractive, true);

  const exiting = computePspScrollChoreography(-950, h, vh);
  assert.equal(exiting.phase, 'exit');
  assert.ok(exiting.pspNormX < 0 && exiting.pspNormX > -1);
  assert.ok(exiting.aboutMeNormX > 0 && exiting.aboutMeNormX < 1);

  const post = computePspScrollChoreography(-1300, h, vh);
  assert.equal(post.phase, 'post');
  assert.equal(post.pspNormX, -1);
  assert.equal(post.aboutMeNormX, 1);
  assert.equal(post.aboutMeOpacity, 0);
});

test('computeLaptopDivePose and computeHeroInnerFit calculate desktop, mobile, and fullscreen zoom transforms', () => {
  const heroDesktop = computeLaptopDivePose('hero', 1440, 900);
  assert.equal(heroDesktop.isMobile, false);
  assert.equal(heroDesktop.y, 0);
  assert.ok(heroDesktop.s >= 900 / 810);

  const fit = computeHeroInnerFit(heroDesktop, 1440, 900);
  assert.ok(fit.wmWidth > 1000 && fit.wmWidth <= 1440);
  assert.ok(fit.badgeLeft <= 986);
  assert.ok(fit.badgeTop <= -165);

  const caseDesktop = computeLaptopDivePose('case', 1440, 900);
  assert.equal(caseDesktop.isMobile, false);
  assert.ok(caseDesktop.s > 0.8 && caseDesktop.s < 1.3);

  const fullDesktop = computeLaptopDivePose('fullscreen', 1440, 900);
  // Screen rect (272.8, 102.7, 894.4 x 604.7) in transformed coords must cover 1440x900
  const screenLeftPx = fullDesktop.x + 272.8 * fullDesktop.s;
  const screenRightPx = fullDesktop.x + (272.8 + 894.4) * fullDesktop.s;
  const screenTopPx = fullDesktop.y + 102.7 * fullDesktop.s;
  const screenBottomPx = fullDesktop.y + (102.7 + 604.7) * fullDesktop.s;
  assert.ok(screenLeftPx <= 0);
  assert.ok(screenRightPx >= 1440);
  assert.ok(screenTopPx <= 0);
  assert.ok(screenBottomPx >= 900);

  const heroMobile = computeLaptopDivePose('hero', 390, 844);
  assert.equal(heroMobile.isMobile, true);
  assert.ok(heroMobile.s > 0);
});

test('computeTransitionPlaybackRate peaks mid-clip and detects completion', () => {
  const start = computeTransitionPlaybackRate(0, 5.04);
  assert.equal(start.progress, 0);
  assert.ok(start.playbackRate >= 1.79 && start.playbackRate <= 1.81);
  assert.equal(start.isFinished, false);

  const mid = computeTransitionPlaybackRate(2.3, 5.04);
  assert.ok(mid.playbackRate > 3.8);
  assert.equal(mid.isFinished, false);

  const end = computeTransitionPlaybackRate(5.03, 5.04);
  assert.equal(end.isFinished, true);
});

test('computeContactsChoreography assembles particles on approach and drops lanyard at section end', () => {
  const farAbove = computeContactsChoreography(1400, 1800, 900);
  assert.equal(farAbove.particleAssembly, 0);
  assert.equal(farAbove.lanyardRevealed, false);
  assert.equal(farAbove.lanyardDropY, -108);
  assert.equal(farAbove.dockOpacity, 0);

  const approaching = computeContactsChoreography(500, 1800, 900);
  assert.ok(approaching.particleAssembly > 0.4 && approaching.particleAssembly < 1);
  assert.ok(approaching.particleDepth < 42 && approaching.particleDepth > 2.2);
  assert.equal(approaching.lanyardRevealed, false);

  const sectionPinned = computeContactsChoreography(0, 1800, 900);
  assert.equal(sectionPinned.particleAssembly, 1);
  assert.ok(Math.abs(sectionPinned.particleDepth - 2.2) < 0.01);
  assert.equal(sectionPinned.dockOpacity, 1);
  assert.equal(sectionPinned.lanyardRevealed, false);

  const atEnd = computeContactsChoreography(-700, 1800, 900);
  assert.equal(atEnd.particleAssembly, 1);
  assert.equal(atEnd.lanyardRevealed, true);
  assert.equal(atEnd.lanyardDropY, 0);
});

test('computeCreativeStarRoll keeps star docked above finale and rolls cleanly to center at bottom', () => {
  const above = computeCreativeStarRoll(1100, 900);
  assert.equal(above.rollProgress, 0);
  assert.equal(above.buttonOpacity, 0);
  assert.equal(above.buttonOffsetY, 22);

  const entering = computeCreativeStarRoll(450, 900);
  assert.ok(entering.rollProgress > 0.4 && entering.rollProgress < 0.7);
  assert.ok(entering.buttonOpacity > 0 && entering.buttonOpacity < 1);

  const settled = computeCreativeStarRoll(0, 900);
  assert.equal(settled.rollProgress, 1);
  assert.equal(settled.buttonOpacity, 1);
  assert.equal(settled.buttonOffsetY, 0);
});

test('liquid trail cursor state snaps on first move, swells on motion, and drains to 0 when stopped', () => {
  const [nx, ny] = clientToNdc(720, 450, 1440, 900);
  assert.equal(nx, 0);
  assert.equal(ny, 0);

  const state = createLiquidTrailState(LIQUID_REVEAL_PARAMS.trailSamples);
  assert.equal(state.hasMoved, false);

  const beforeMove = stepLiquidTrailFrame(state, 1440 / 900);
  assert.equal(beforeMove.pace, 0);
  assert.equal(beforeMove.gate, 0);

  // First pointermove snaps all samples to (-0.2, 0.1) with 0 pace so no streak from center occurs
  recordLiquidPointerMove(state, -0.2, 0.1);
  assert.equal(state.hasMoved, true);
  assert.equal(state.pace, 0);
  assert.ok(Math.abs(state.trail[0] - -0.2) < 1e-6);
  assert.ok(Math.abs(state.trail[(state.trailSamples - 1) * 2] - -0.2) < 1e-6);

  const firstFrame = stepLiquidTrailFrame(state, 1440 / 900);
  assert.equal(firstFrame.pace, 0);
  assert.equal(firstFrame.gate, 0);

  // Rapid drag across character swells pace and opens gate
  for (let i = 1; i <= 15; i++) {
    recordLiquidPointerMove(state, -0.2 + i * 0.04, 0.1 + i * 0.02);
    stepLiquidTrailFrame(state, 1440 / 900);
  }
  const activeFrame = stepLiquidTrailFrame(state, 1440 / 900);
  assert.ok(activeFrame.pace > LIQUID_REVEAL_PARAMS.paceThreshold);
  assert.ok(activeFrame.gate > 0.5);
  assert.ok(activeFrame.trailMax[0] > activeFrame.trailMin[0]);
  assert.ok(activeFrame.trailMax[1] > activeFrame.trailMin[1]);

  // Stopping pointer drains pace and gate cleanly back to 0
  for (let i = 0; i < 60; i++) {
    stepLiquidTrailFrame(state, 1440 / 900);
  }
  const drainedFrame = stepLiquidTrailFrame(state, 1440 / 900);
  assert.ok(drainedFrame.pace < LIQUID_REVEAL_PARAMS.paceThreshold);
  assert.equal(drainedFrame.gate, 0);
});

